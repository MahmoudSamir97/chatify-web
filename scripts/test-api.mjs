// Only start a fresh, isolated test server from the reviewed API revision.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const sha = '20f033e8159d902c510f1055ca4cab9e71207efa';
const location = process.env.CHATIFY_TEST_API;
if (!location)
  throw new Error('Set CHATIFY_TEST_API to the disposable API checkout. See README.');
const git = (...args) =>
  execFileSync('git', ['-C', location, ...args], { encoding: 'utf8' }).trim();
if (git('rev-parse', 'HEAD') !== sha || git('status', '--porcelain'))
  throw new Error('Expected clean API checkout at ' + sha);
const require = createRequire(resolve(location, 'package.json'));
const origin = 'http://localhost:4173';
Object.assign(process.env, {
  NODE_ENV: 'test',
  BASE_URL: origin,
  CLIENT_URL: origin,
  BCRYPT_SALT: '4',
  JWT_SECRET: randomBytes(32).toString('hex'),
});
delete process.env.TEST_DATABASE_URL;
delete process.env.DATABASE_URL;
const mail = new Map();
require('nodemailer').createTransport = () => ({
  sendMail: async ({ to, html }) => {
    const url = html.match(/href="(http:\/\/localhost:4173\/auth\/[^"]+)"/)?.[1];
    if (url) mail.set(to, url);
  },
});
const cloud = require('cloudinary').v2;
cloud.uploader.upload = async () => ({
  public_id: 'test',
  secure_url: 'https://example.invalid/image.jpg',
});
cloud.uploader.destroy = async () => ({ result: 'ok' });
const { app, createLoggedInUser } = require('./tests/helpers');
process.env.BASE_URL = origin;
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongo = await MongoMemoryServer.create();
const mongoose = require('mongoose');
await mongoose.connect(mongo.getUri());
const users = [];
for (const [i, fullname] of ['Maya Chen', 'Leo Brooks', 'Nora Diaz', 'Amir Khalil'].entries()) {
  users.push(
    await createLoggedInUser({
      fullname,
      username: fullname.split(' ')[0] + 'Studio' + (i + 1),
      email: 'user' + (i + 1) + '@example.com',
    }),
  );
}
for (const peer of users.slice(1)) {
  await users[0].agent.post('/api/chat').send({ userId: peer.user._id }).expect(201);
}
const server = createServer((req, res) => {
  if (req.url.startsWith('/mail/')) {
    const url = mail.get(req.url.slice(6));
    res.writeHead(url ? 200 : 404, { 'Content-Type': 'text/plain' });
    res.end(url);
    return;
  }
  app(req, res);
});
const io = require('./socket')(server);
app.set('io', io);
server.listen(4174, '127.0.0.1');
async function stop() {
  io.close();
  await mongoose.disconnect();
  await mongo.stop();
  process.exit(0);
}
process.once('SIGTERM', stop);
process.once('SIGINT', stop);
