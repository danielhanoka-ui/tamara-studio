/**
 * Every spec except the consent spec starts as a visitor who already answered the cookie banner, so the
 * banner does not sit over what the spec is testing. The timestamp is set at run time to stay inside the
 * twelve-month validity window.
 */
export const answeredConsent = {
  cookies: [],
  origins: [
    {
      origin: "http://localhost:3000",
      localStorage: [{ name: "tamara.consent.v1", value: JSON.stringify({ v: 1, choice: "necessary", at: Date.now() }) }],
    },
  ],
};

export const freshVisitor = { cookies: [], origins: [] };
