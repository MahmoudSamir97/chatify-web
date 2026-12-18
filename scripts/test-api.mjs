// Only start a fresh, isolated test server from the reviewed API revision.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const sha = 'd02e85316edeb89c51ccea1a749403091518052a';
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
// Always capture mail locally even when the shell has a live relay configured.
delete process.env.GOOGLE_MAIL_URL;
delete process.env.GOOGLE_MAIL_KEY;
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
for (const [i, fullname] of [
  'Maya Chen',
  'Leo Brooks',
  'Nora Diaz',
  'Amir Khalil',
  'June Park',
  'Sam Rivera',
  'Aria Bennett',
  'Oscar Lane',
].entries()) {
  users.push(
    await createLoggedInUser({
      fullname,
      username: fullname.toLowerCase().replace(' ', '') + (i + 1),
      email: 'user' + (i + 1) + '@example.com',
    }),
  );
}
const conversations = [
  [],
  ['The new posters look great!'],
  ['See you at the studio'],
  ['Coffee tomorrow?'],
  ['I sent the latest sketches.'],
  ['That works for me ✨'],
  ['Thanks for the notes!'],
];
for (const [i, peer] of users.slice(1).entries()) {
  const { body } = await users[0].agent
    .post('/api/chat')
    .send({ userId: peer.user._id })
    .expect(201);
  const chatId = body.newChatWithPopulated._id;
  for (const content of conversations[i])
    await peer.agent.post('/api/message').send({ chatId, content }).expect(201);
  if (i === 4)
    await require('./models/messageModel').insertMany(
      Array.from({ length: 110 }, (_, index) => ({
        chat: chatId,
        sender: peer.user._id,
        content: 'Archive entry ' + index,
      })),
    );
}
const group = await users[0].agent
  .post('/api/chat/create-group')
  .send({ users: users.slice(1, 4).map((p) => p.user._id), groupName: 'Design circle' })
  .expect(201);
await users[2].agent
  .post('/api/message')
  .send({ chatId: group.body._id, content: 'New moodboard is ready' })
  .expect(201);
// The initial inbox is historical context, already read on all devices.
const seededAt = new Date();
await require('./models/messageModel').updateMany(
  { 'receipts.0': { $exists: true } },
  { $set: { 'receipts.$[].readAt': seededAt, 'receipts.$[].deliveredAt': seededAt } },
);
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
