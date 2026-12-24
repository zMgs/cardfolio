// Compare complete CSP directive names and tokens, never URL substrings.
function directive(policy, name) {
  const matches = policy.split(';').map(part=>part.trim().split(/\s+/)).filter(tokens=>tokens[0]===name);
  if(matches.length!==1) throw new Error(`Expected one CSP directive: ${name}`);
  return matches[0].slice(1);
}
// A CSP source is a complete token, not a substring of the policy.
// Parse absolute URL sources to compare the actual hostname, including URLs
// with an explicit path or port. Non-URL CSP keywords are not URL sources.
function sourcesForHostname(policy, hostname) {
  return policy.split(/[;\s]+/).filter(token => {
    try { return new URL(token).hostname === hostname; }
    catch { return false; }
  });
}
module.exports={directive,sourcesForHostname};
