# Agility Rehabilitation - website redesign (front-end build)

Static HTML/CSS/JS build of the redesigned agilityrehab.com.au. 20 pages, one shared stylesheet and one shared script. No build step.

## Run it

    npm start        # serves the folder at http://localhost:8080

## Test it

    npm install
    npx playwright install chromium
    npm test

The suite loads every page at desktop (1440), tablet (820) and phone (390) widths and checks: no script errors or failed requests, no horizontal scroll, all images load, scroll reveals complete, controls are at least 44px tall, one H1 per page, title / meta description / canonical present, every image has alt text, every form field is labelled, every internal link and anchor resolves, WCAG 2.2 AA via axe-core, and that the menus, slider, blog filter, video pause control and reduced-motion mode work.

## Structure

- `*.html` - one file per page. File names follow the live URL slugs (`/about` -> `about.html`). Each page carries its canonical URL.
- `assets/css/site.css` - all styles. Layout responds with container queries on `.ar`.
- `assets/js/site.js` - progressive enhancement only (menus, slider, filter, scroll effects). Pages work without it.
- `assets/media/` - optimised images and two muted background video loops cut from the supplied films.
- `tests/run.js` - the test suite.

## Still to do before go-live

- Wire the referral and feedback forms to a backend (they are static markup; submit buttons are `type="button"`).
- Replace the map placeholders on Contact with lazy-loaded Google Map embeds.
- Build the remaining blog posts from the article template (`hydrotherapy-what-is-it-and-how-can-it-help.html`). Every blog row currently links to that one template.
- 301 the four dead home-carousel URLs: `/mobile-services`, `/clinic-based-services`, `/hydrotherapy`, `/gym-based-exercise` -> the matching sections of `/exercise-physiology`.
- Confirm with the client: "nearly 2000 patients" (home said 2000, about said 1000), the two date field labels on the referral form, and licences for the stock blog thumbnails.
- Swap in a vector logo (supplied PNG is 286px wide).
