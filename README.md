# Resurgence website

One static page for [Resurgence](https://mod.io/g/pavlov/m/resurgence), the extraction-shooter mod for Pavlov VR.

Everything is in `index.html`: the markup, the styles and a small script. There is no framework, no build step and nothing to install.

## Preview

Open `index.html` in a browser, or serve the folder:

```sh
python -m http.server 4173
```

then visit <http://localhost:4173>.

## Deploy

The site is published with GitHub Pages at <https://resurgence.live>. Push to `main` and the live site updates a minute or two later. GitHub serves the repository as it is; the empty `.nojekyll` file tells it to skip its own site builder, and the `CNAME` file holds the domain (<https://sudomarcus.github.io> forwards to it).

`og:image` in `index.html` holds the full address of `og.jpg`, because some apps only show link previews when that address is complete. If the site moves to another domain, change it there.

The folder also works on any other static host. `vercel.json` adds two things on Vercel (other hosts, GitHub Pages included, ignore it): a few security headers, and a one-year cache for everything in `img/`. With that cache, **give a changed image a new file name** instead of overwriting the old one, or returning visitors keep seeing the old picture.

## Editing

- **Text, links and tiers** are plain HTML in `index.html`.
- **The look** comes from a handful of values at the top of the `<style>` block: two text colours, one line colour, four type sizes, one spacing unit and one curve for every fade to black. Change them there and the whole page follows.
- **The font** is Stratum 2, served by the Adobe Fonts web project `auu5jkl`. If that project is ever removed, the page still works and falls back to Arial.

## Screenshots

The gallery shows the `<picture>` blocks inside `<div class="shots">`, in order. The dots are created automatically, one per picture.

To add a screenshot (needs [ffmpeg](https://ffmpeg.org) installed):

```sh
node tools/optimize-images.mjs path/to/screenshot.jpg bunker
```

This crops the image to 16:9, writes `img/bunker-720.avif`, `-1080.avif`, `-1440.avif` and `img/bunker.jpg`, and prints the `<picture>` block to paste into the gallery. Replace the placeholder `alt` text with a short description of the picture.

The first picture in the gallery is the one visitors see while the page loads, so it is marked differently from the rest: it has `fetchpriority="high"` and no `loading="lazy"`. If you put a different picture first, move those markings with it.

## Credits

The cart icon is from [Bootstrap Icons](https://icons.getbootstrap.com) (MIT licence). The other button icons are the YouTube, mod.io and Discord logos.
