// Compare complete CSP directive names and tokens, never URL substrings.
function directive(policy, name) {
  const matches = policy.split(';').map(part=>part.trim().split(/\s+/)).filter(tokens=>tokens[0]===name);
  if(matches.length!==1) throw new Error(`Expected one CSP directive: ${name}`);
  return matches[0].slice(1);
}
module.exports={directive};
