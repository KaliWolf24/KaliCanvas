# Adding a creator

KaliCanvas reads two lists:

- `data/creators.json` is the people
- `data/listings.json` is what they sell

Images and videos live in the `media` folder. When these files change on the `main` branch, GitHub publishes the site.

You approve people yourself. The site does not have accounts.

## When an application arrives

Applications are emails to ktbug2024@gmail.com with the subject `KaliCanvas creator application`.

1. Read the email.
2. Check that the person says they are 18 or older and that they agree to the rules.
3. Open their links. The work must be AI-generated and safe for work. No nudity, no sexual content, no real person without consent, no deepfakes, and no copyrighted characters or brands.
4. If you approve them, add them with the steps below, then reply to the email.
5. If you do not approve them, reply and do not add them.

Do not put their private email in the JSON files. The public page does not have an email field. Payment handles are public, because buyers use them to pay.

## Add the files

Put photos and videos in `media`, in a folder named with the creator's id.

Use png, jpg, jpeg, webp, or gif for pictures. Use mp4 or webm for video. Do not use svg.

A creator id and a listing id are the web address. Use 2 to 40 characters: lowercase letters, numbers, and hyphens. `your-name` becomes `/creator/your-name/`. Do not start or end with a hyphen. Two people cannot share an id. Two listings cannot share an id.

## Add the creator

Open `data/creators.json`. It is a list. A list starts with `[` and ends with `]`. Each person is one object inside that list. Put a comma between objects. Do not put a comma after the last object.

Copy this object, paste it inside the list, and fill it in.

```json
{
  "id": "",
  "displayName": "",
  "bio": "",
  "avatar": "",
  "payments": {
    "paypal": "",
    "venmo": "",
    "chime": ""
  },
  "socials": {
    "website": "",
    "youtube": "",
    "x": ""
  },
  "live": {
    "isLive": false,
    "url": "",
    "title": ""
  }
}
```

- `id` is the short name used in the address.
- `displayName` is the name buyers see.
- `bio` is a short text. You can leave it as `""`.
- `avatar` is a picture path such as `media/your-name/avatar.jpg`. You can leave it as `""` and the site will show initials.
- `paypal` is the PayPal.me name only, or the full `https://paypal.me/...` link. The button goes to that person.
- `venmo` is the Venmo username, with or without `@`.
- `chime` is the Chime $Cashtag, with or without `$`. The site shows it and adds a copy button. Chime is pay-a-person. The buyer sends the money in the Chime app.
- Leave a payment as `""` if they do not use it. The button will not appear.
- Social links must start with `https://`. You can also use `instagram`, `facebook`, `snapchat`, and `telegram`. Only those fields are allowed. A link the site does not list will stop the build.
- `live.isLive` is `true` or `false`, without quotes.
- `live.url` is a YouTube Live link or an X live link.
- `live.title` is the name of the stream. Required when they are live.

If the YouTube link contains the video id (a normal watch link, a `/live/` link, or a youtu.be link), the Live page plays it. If the link is only a channel page, the Live page shows a button that opens YouTube. X links always open on X.

The site does not ask YouTube if the stream is actually on. Set `isLive` to `true` only while they are live, and set it back to `false` when they stop. The change shows up after GitHub publishes the site, not the moment you type it.

## Add a listing

Open `data/listings.json`. Same kind of list. Copy this object and fill it in.

```json
{
  "id": "",
  "creatorId": "",
  "title": "",
  "type": "art",
  "price": 0,
  "preview": "",
  "description": "",
  "tags": []
}
```

- `creatorId` must match a creator `id`.
- `type` is one of `art`, `video`, `pack`, or `other`. Keep the quotes.
- `price` is a number in US dollars. Write `18` or `12.5`, not `"$18"` and not `"18"`.
- `preview` is the file buyers see, such as `media/your-name/night.png`. Video listings use an mp4 or webm file.
- `description` is plain text. Blank lines start a new paragraph. Do not write HTML.
- `tags` is a list of short words, such as `["neon", "night"]`. You can use `[]` if there are none.

Listings appear in the order they sit in the file. Put a new one at the top if you want it first.

The public address is `/listing/` plus the id.

## Publish

Commit the JSON and the media files to the `main` branch.

On GitHub's website: edit the file, then use **Commit changes** and choose the `main` branch.

On your computer:

```bash
node scripts/build.js
node scripts/check.js
```

If a line is wrong, the build prints what to fix. A missing image, a bad id, or a price in quotes will stop the build so a broken page is not published.

Push `main`. The **Publish site** action builds the site and GitHub Pages updates https://kaliwolf24.github.io/KaliCanvas/

## Remove someone

Delete that person's object from `data/creators.json`. Delete their listings from `data/listings.json`. You can delete their folder in `media` too. Commit to `main`.

## Go live, then come down

1. Set `live.url` to the YouTube or X link.
2. Set `live.title` to the stream name.
3. Set `live.isLive` to `true`.
4. Commit to `main` and wait until the Publish site action finishes.
5. When the stream ends, set `live.isLive` to `false` and commit again.
