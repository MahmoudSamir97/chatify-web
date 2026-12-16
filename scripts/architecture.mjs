import { ESLint } from 'eslint';
const eslint = new ESLint();
const results = await eslint.lintFiles(['src']);
const errors = results.flatMap((result) =>
  result.messages
    .filter((item) => item.ruleId === 'fsd/boundaries' || item.fatal)
    .map((item) => result.filePath + ':' + item.line + ' ' + item.message),
);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else console.log('Checked import boundaries and cycles in', results.length, 'files');
