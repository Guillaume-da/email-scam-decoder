# Chrome Web Store listing — English

Text to paste into the developer dashboard. **Write nothing here that is not true of the code**: a
reviewer compares the listing to the package, and §2.2 of the project forbids promising a safety
nothing measures.

---

## Name

```
Email scam decoder
```

Comes from `src/public/_locales/en/messages.json`, key `extName`.

## Short description — 132 characters maximum

```
Explains the fraud techniques found in the email you have open. Local analysis, no third-party server.
```

102 characters. Identical to the manifest's `extDescription`; `tests/i18n.test.ts` checks the length
and rejects the words "safe" and "secure".

## Category

**Productivity**, not Security — the Security category raises antivirus-and-blocking expectations
the extension explicitly refuses.

---

## Detailed description

```
Gmail already filters spam. What nobody does is show you WHY a message is questionable — which
trick is being used, and with which exact values.

That is what this extension does. It is not a spam filter, not an antivirus, and it returns no
binary verdict. It explains.

WHAT YOU SEE

A discreet badge is added to the header of the open message: a level, a signal count, a link to
the analysis. The detail lives in a side panel at the edge of the window — the message stays
readable while you read the diagnosis.

Every signal is explained in four blocks:
• what was detected, with the real values from the message;
• the trick being used, in plain language;
• what the attacker is after;
• one concrete thing to do.

A technical tab gives the SPF, DKIM and DMARC results, the link breakdown, and each signal's
contribution to the score. An options page holds the full glossary of techniques, readable outside
any message.

That same page accepts a saved .eml message, examined with the same rules. Useful for mail received
outside Gmail. The file is read on your machine and is not kept; this is not monitoring of the
mailbox it came from.

57 RULES, EIGHT FAMILIES

Sender impersonation — the display name says "Bank", the address says otherwise.
Technical authentication — SPF, DKIM, DMARC and their alignment, explained when they fail.
Domains and links — the link text against its real destination, lookalike domains.
Attachments — the formats and combinations used to get something executed.
Social engineering — urgency, threat, secrecy, the unusual request.
Filter evasion — the devices used to slip through.
Relationship context — does this first contact resemble the mail you usually receive?
Deceptive characters — the Cyrillic "а" passing itself off as a Latin "a".

100% LOCAL

The analysis runs in your browser. No message content is transmitted to anyone — no account, no
sign-up, no analysis server, no analytics. There is no infrastructure behind this extension.

One single network request is made, and it goes to Gmail itself: the one your browser already
makes when you click "Show original". It retrieves the technical headers Gmail does not display.
Saying "no network requests" would be shorter, and untrue — the privacy policy describes it in
full.

WHAT IT NEVER DOES

It deletes nothing, blocks nothing, moves nothing, and replies to no one on your behalf. It
informs, and that is all.

And it will never tell you a message is safe. The lowest level reads "no signal detected",
followed by "this does not establish that the message is genuine". It only knows the techniques it
was taught; a scam may use none of them. A tool that shows a green light teaches you to trust a
green light.

ACKNOWLEDGED LIMITS

A very large message is only partly analysed, and the truncation is always shown. The calibration
rests on a corpus of largely synthetic messages: an unusual but legitimate email can raise
signals. You can exclude a sender you know to be legitimate, and undo that from the options page.

Gmail desktop interface only. French and English.

The source code is public and verifiable.
```

**To paste into the dashboard, use `listing.en.txt`**: same text, one line per paragraph. The store
field preserves line breaks, and the 100-character wrapping of the block above would show up as-is
in the published listing. Any edit to the text must be carried into both files.

---

## What must not be written

- "protects", "blocks", "secures" — the extension acts on nothing.
- "detects all phishing", "99%" — no such figure is measured.
- "an alternative to antivirus" — untrue, and dangerous.
- No brand logo or brand name: Gmail is named as a technical target, never as a partner. Do not put
  "Gmail" in the extension name.
