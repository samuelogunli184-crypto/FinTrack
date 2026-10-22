FINTRACK LOGO PACK
Colors: primary #7C6CFF, highlight #8D80FF, ink #17142E, dark background #0E0C1F

NAMING: "-light" files are for LIGHT backgrounds / light mode. "-dark" files are for DARK backgrounds / dark mode.

svg/      Best for the website (sharp at any size, tiny file size). Wordmark text is outlined, so no font is needed.
png/      Same logos as images. Number in name = width in px. icon-*, logo-horizontal-*, logo-stacked-* (transparent background).
favicon/  favicon.ico, favicon.svg, favicon-16/32/48.png, apple-touch-icon.png (180), android-chrome-192/512.png
social/   og-image-light/dark.png (1200x630) for link previews on WhatsApp, X, Facebook, etc.

HTML <head> (put the favicon folder files in your site root / public folder):
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <meta property="og:image" content="https://YOUR-DOMAIN/og-image-dark.png">

Switch logo with the visitor's system theme:
  <picture>
    <source srcset="/logo-horizontal-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="/logo-horizontal-light.svg" alt="FinTrack" height="40">
  </picture>

If your app has its own light/dark toggle, render both <img> tags and show/hide them with your theme class in CSS.
