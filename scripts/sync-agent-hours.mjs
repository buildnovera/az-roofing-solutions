/* Sync the Retell agent's opening hours with the ones on the site.
 *
 * The site says Monday–Thursday 8–5, Friday–Sunday closed (from the Google
 * Business listing). The agent's prompt was written when the hours were
 * believed to be Monday–Friday, so run this once to correct it:
 *
 *   node --env-file=.env scripts/sync-agent-hours.mjs          # dry run
 *   node --env-file=.env scripts/sync-agent-hours.mjs --write  # apply
 *
 * It reads the current prompt, rewrites only the hours sentences, prints a
 * diff, and PATCHes the LLM when --write is passed. Nothing else is touched.
 */
const API = 'https://api.retellai.com';
const KEY = process.env.RETELL_API_KEY;
const LLM_ID = process.env.RETELL_LLM_ID;
const WRITE = process.argv.includes('--write');

if (!KEY || !LLM_ID) {
  console.error('Set RETELL_API_KEY and RETELL_LLM_ID (they are in .env).');
  process.exit(1);
}

const call = async (path, init = {}) => {
  const res = await fetch(API + path, {
    ...init,
    headers: {
      Authorization: 'Bearer ' + KEY,
      'Content-Type': 'application/json',
      ...(init.headers || {})
    }
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`${init.method || 'GET'} ${path} → ${res.status}: ${body.slice(0, 400)}`);
  return body ? JSON.parse(body) : {};
};

// Every way the old hours could have been phrased in the prompt.
const RULES = [
  [/Monday\s*(?:-|–|—|to|through)\s*Friday/gi, 'Monday through Thursday'],
  [/Mon\.?\s*(?:-|–|—)\s*Fri\.?/gi, 'Mon–Thu'],
  [/weekdays/gi, 'Monday through Thursday'],
  [/closed (?:on )?(?:Saturday|Saturdays) and (?:Sunday|Sundays)/gi,
   'closed Friday, Saturday and Sunday'],
  [/closed (?:on )?weekends/gi, 'closed Friday, Saturday and Sunday']
];

const rewrite = (text) => RULES.reduce((s, [re, to]) => s.replace(re, to), text);

const llm = await call('/get-retell-llm/' + LLM_ID);
const before = llm.general_prompt || '';
const after = rewrite(before);

if (before === after) {
  console.log('No hours phrasing found to change — the prompt already looks correct.');
  console.log('Check it by hand if you are unsure:\n');
  console.log(before.slice(0, 1200));
  process.exit(0);
}

console.log('--- lines that change ---');
const b = before.split('\n'), a = after.split('\n');
b.forEach((line, i) => {
  if (line !== a[i]) console.log('- ' + line + '\n+ ' + a[i]);
});

if (!WRITE) {
  console.log('\nDry run. Re-run with --write to apply.');
  process.exit(0);
}

await call('/update-retell-llm/' + LLM_ID, {
  method: 'PATCH',
  body: JSON.stringify({ general_prompt: after })
});
console.log('\nUpdated ' + LLM_ID + '. New web calls use the corrected hours immediately.');
