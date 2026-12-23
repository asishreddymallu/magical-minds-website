/**
 * What an unconfirmed claim looks like in this academy's words (docs/PLAN.md, Phase 7b). The publish gate
 * cannot hold plain copy back, so this deny-list is the other half of the trust rule: it is run over every
 * word production shows on About, Programs, Competitions, Contact and the FAQ's stub, and over the FAQ's
 * drafted answers before the academy signs them off. A sentence that says more than the academy has
 * confirmed (a number, "live", "small batches", "every child", a credential) is a claim nobody has checked.
 */
export const UNCONFIRMED: [string, RegExp][] = [
  ["a number", /\d/],
  ["'live' classes", /\blive\b/i],
  ["small batches or groups", /\bsmall\b/i],
  ["a universal claim about every student or child", /\bevery (student|child|learner|kid)\b/i],
  ["a universal claim about every batch", /\b(every|all|each)( of)?( our| the)? batch(es)?\b/i],
  ["a claim about how a child moves between levels", /one level at a time|level[- ]by[- ]level|one step at a time|\bmov(e|es|ing) up\b/i],
  ["a credential", /certif|qualif|trained|accredit/i],
  ["experience or years", /experienc|\byears?\b/i],
  ["a guarantee or a superlative", /guarantee|\bbest\b|\bleading\b|\btop\b|#1/i],
  ["personal or one-to-one attention", /personal|one-on-one|one-to-one|individual/i],
  ["a price", /\bfees?\b|\bprice|\bcost|₹|\brs\b/i],
];
