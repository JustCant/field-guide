import fs from 'node:fs/promises';
import path from 'node:path';
import matter from 'gray-matter';
import { marked } from 'marked';

const CONTENT_DIR = 'content/parks';
const STATIC_DIR = 'static';
const OUT_DIR = 'dist';

// Prefix for internal links. Empty locally; '/field-guide' on GitHub Pages.
const BASE_PATH = process.env.BASE_PATH ?? '';

// ---------- Templates: functions that take data and return an HTML string ----------

const layout = ({ title, body }) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title}</title>
    <link rel="stylesheet" href="${BASE_PATH}/style.css">
  </head>
  <body>
    <main>${body}</main>
  </body>
</html>
`;

// Step 4a: the contents of one park's page.
const parkPage = (park) => `
      <a href="${BASE_PATH}/">All parks</a>
      <h1>${park.title}</h1>
      <p>${park.state}, established ${park.established}</p>
      ${park.html}`;

// Step 6a: the contents of the homepage, with a link to every park.
const homePage = (parks) => `
      <h1>Field Guide</h1>
      <ul>
        ${parks.map((park) => `<li><a href="${BASE_PATH}/parks/${park.slug}/">${park.title}</a> (${park.state})</li>`).join('\n        ')}
      </ul>
    `;

// ---------- Build steps ----------

// Step 1: start every build from an empty OUT_DIR, so deleted pages don't linger.
async function clean() {
  await fs.rm(OUT_DIR, { recursive: true, force: true });
  await fs.mkdir(OUT_DIR);
}

// Steps 2 + 3: read every Markdown file and turn it into a plain object.
async function loadParks() {
  const files = (await fs.readdir(CONTENT_DIR)).filter((file) => file.endsWith('.md'));

  return Promise.all(
    files.map(async (file) => {
      const source = await fs.readFile(path.join(CONTENT_DIR, file), 'utf8');
      const { data, content } = matter(source);

      return {
        ...data,
        slug: path.basename(file, '.md'),
        html: marked.parse(content),
      };
    }),
  );
}

// Step 5: save a page as <urlPath>/index.html, which gives it a clean URL.
async function writePage(urlPath, html) {
  const dir = path.join(OUT_DIR, urlPath);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, 'index.html'), html);
}

// Step 7: copy files that need no processing, such as the stylesheet.
async function copyStatic() {
  await fs.cp(STATIC_DIR, OUT_DIR, { recursive: true });
}

// ---------- Run ----------

await clean();
const parks = await loadParks();

// Step 4b: render and write one page per park.
for (const park of parks) {
  await writePage(`parks/${park.slug}`, layout({ title: park.title, body: parkPage(park) }));
}

// Step 6b: render and write the homepage from the same data.
await writePage('', layout({ title: 'Field Guide', body: homePage(parks) }));

await copyStatic();

console.log(`Loaded ${parks.length} parks.`);
