# Birthday invite

An animated card for one party: a snowy house that opens down into the basement. A button starts an email saying what the guest is bringing. Three other covers (an envelope, a fridge and birthday candles) work too.

**The address, the time, the photo and the email address are not readable in this repo.** They are locked in `sealed.js` and `locked/`, and only the full link, the one that ends in `#` and a key, opens them. Anyone who finds this repo sees the covers and nothing more.

## Change something

1. Edit `details.local.json`, or replace a picture in `photos.local/` (square works best). Both stay on the PC and are never uploaded. `details.example.json` shows the format.
2. Run `node build.mjs`. It prints the short link to send, and one link for each cover. The links stay the same as long as `key` does.
3. Commit and push. The pages update by themselves a minute or so later.

The words on the cards are in `build.mjs`, the covers are in `covers/`, and the look is in `card.css`.

## Answers

The buttons start an email with the subject `Birthday RSVP: Yes` or `Birthday RSVP: No`, so a search for "Birthday RSVP" finds every answer.
