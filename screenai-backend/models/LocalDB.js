import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';

const DB_FILE = path.join(process.cwd(), 'local-db.json');

// Initialize database file if it doesn't exist
function initDb() {
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(
      DB_FILE,
      JSON.stringify({ users: [], jobs: [], candidates: [] }, null, 2)
    );
  }
}

export function readData() {
  initDb();
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (e) {
    return { users: [], jobs: [], candidates: [] };
  }
}

export function writeData(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// Custom Thenable Query class to mimic Mongoose chainable queries like .populate() and .lean()
class LocalQuery {
  constructor(promise) {
    this.promise = promise;
  }

  populate(options) {
    this.promise = this.promise.then((result) => {
      if (!result) return null;
      const db = readData();
      
      const populateItem = (item) => {
        if (!item) return null;
        // Mock populate candidate.job
        if (item.job && typeof item.job === 'string') {
          const job = db.jobs.find((j) => j._id === item.job);
          if (job) {
            const questionsArray = [...(job.questions || [])];
            questionsArray.id = (id) => questionsArray.find((q) => q._id === id.toString());
            item.job = {
              ...job,
              questions: questionsArray
            };
          }
        }
        return item;
      };

      if (Array.isArray(result)) {
        return result.map(populateItem);
      }
      return populateItem(result);
    });
    return this;
  }

  lean() {
    // Lean doesn't do anything special in JSON, just return this query for chaining
    return this;
  }

  select(fields) {
    // Select is mocked, return this query for chaining
    return this;
  }

  sort(options) {
    // Sort is mocked, return this query for chaining
    return this;
  }

  then(onFulfilled, onRejected) {
    return this.promise.then(onFulfilled, onRejected);
  }
}

export class LocalUser {
  constructor(data) {
    Object.assign(this, data);
  }

  static findOne({ email }) {
    const db = readData();
    const user = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    return new LocalQuery(Promise.resolve(user ? new LocalUser(user) : null));
  }

  static findById(id) {
    const db = readData();
    const user = db.users.find((u) => u._id === id.toString());
    return new LocalQuery(Promise.resolve(user ? new LocalUser(user) : null));
  }

  static async create(data) {
    const db = readData();
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(data.password, salt);
    
    const newUser = {
      _id: 'u_' + Math.random().toString(36).substring(2, 9),
      ...data,
      password: hashedPassword,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    db.users.push(newUser);
    writeData(db);
    return new LocalUser(newUser);
  }

  async comparePassword(enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
  }
}

export class LocalJob {
  constructor(data) {
    Object.assign(this, data);
    
    // Add subdocument helper method questions.id()
    if (this.questions && Array.isArray(this.questions)) {
      this.questions.id = (id) => {
        return this.questions.find((q) => q._id === id.toString());
      };
    }
  }

  static find(query) {
    const db = readData();
    let jobs = db.jobs;
    if (query && query.recruiter) {
      jobs = jobs.filter((j) => j.recruiter === query.recruiter.toString());
    }
    const jobInstances = jobs.map((j) => new LocalJob(j));
    return new LocalQuery(Promise.resolve(jobInstances));
  }

  static findOne(query) {
    const db = readData();
    let job = null;
    if (query && query._id) {
      job = db.jobs.find((j) => j._id === query._id.toString() && (!query.recruiter || j.recruiter === query.recruiter.toString()));
    }
    return new LocalQuery(Promise.resolve(job ? new LocalJob(job) : null));
  }

  static findById(id) {
    const db = readData();
    const job = db.jobs.find((j) => j._id === id.toString());
    return new LocalQuery(Promise.resolve(job ? new LocalJob(job) : null));
  }

  static async create(data) {
    const db = readData();
    
    // Generate IDs for nested questions
    const questionsWithIds = (data.questions || []).map((q) => ({
      _id: 'q_' + Math.random().toString(36).substring(2, 9),
      ...q
    }));

    const newJob = {
      _id: 'j_' + Math.random().toString(36).substring(2, 9),
      ...data,
      recruiter: data.recruiter.toString(),
      questions: questionsWithIds,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    db.jobs.push(newJob);
    writeData(db);
    return new LocalJob(newJob);
  }
}

export class LocalCandidate {
  constructor(data) {
    Object.assign(this, data);
  }

  static find(query) {
    const db = readData();
    let candidates = db.candidates;
    if (query && query.job) {
      candidates = candidates.filter((c) => c.job === query.job.toString());
    }
    const candidateInstances = candidates.map((c) => new LocalCandidate(c));
    return new LocalQuery(Promise.resolve(candidateInstances));
  }

  static findOne(query) {
    const db = readData();
    let candidate = null;
    if (query && query.testToken) {
      candidate = db.candidates.find((c) => c.testToken === query.testToken);
    }
    return new LocalQuery(Promise.resolve(candidate ? new LocalCandidate(candidate) : null));
  }

  static findById(id) {
    const db = readData();
    const candidate = db.candidates.find((c) => c._id === id.toString());
    return new LocalQuery(Promise.resolve(candidate ? new LocalCandidate(candidate) : null));
  }

  static async create(data) {
    const db = readData();

    // Check unique index constraint
    const exists = db.candidates.some(
      (c) => c.email.toLowerCase() === data.email.toLowerCase() && c.job === data.job.toString()
    );
    if (exists) {
      const error = new Error('Candidate has already applied to this job');
      error.code = 11000;
      throw error;
    }

    const newCandidate = {
      _id: 'c_' + Math.random().toString(36).substring(2, 9),
      proctorLogs: [],
      codeSubmissions: [],
      aiReport: { score: 0, feedback: '', cheatingFlagged: false, analysis: { complexity: '', accuracy: '', styling: '' } },
      ...data,
      job: data.job.toString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    db.candidates.push(newCandidate);
    writeData(db);
    return new LocalCandidate(newCandidate);
  }

  async save() {
    const db = readData();
    const index = db.candidates.findIndex((c) => c._id === this._id);
    this.updatedAt = new Date().toISOString();
    
    // Stringify ObjectIDs if present in this instance properties
    const leanCandidate = { ...this };
    if (leanCandidate.job && typeof leanCandidate.job === 'object') {
      leanCandidate.job = leanCandidate.job._id;
    }

    if (index !== -1) {
      db.candidates[index] = leanCandidate;
    } else {
      db.candidates.push(leanCandidate);
    }
    writeData(db);
    return this;
  }
}
