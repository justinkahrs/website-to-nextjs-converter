# Website Scraping & Next.js Generator

A complete workflow for scraping websites and generating modern Next.js applications from the scraped content.

## What This Does

1. **Scraper** (`scraper.js`): Crawls entire websites and extracts content, images, and structure
2. **Generator** (`generator.js`): Creates a complete Next.js project from scraped data
3. **Output**: A production-ready Next.js application with modern design and all original content preserved

## Features

### Scraper
- Recursively crawls all internal pages
- Extracts structured content (headings, paragraphs, images, links)
- Downloads and preserves all images
- Identifies and extracts contact information
- Skips auth-locked paths and unwanted file types
- Stores data in structured JSON format

### Generator
- Creates Next.js 15 app with App Router
- Tailwind CSS for modern styling
- Responsive design (mobile-first)
- TypeScript for type safety
- Preserves all original content 1:1
- Generates navigation from original site structure
- Creates modern, professional design
- SEO metadata included

## Usage

### Scrape a Website

```bash
node scraper.js <url> [outputDir] [--skip=path1,path2,...]
```

**Example:**
```bash
node scraper.js https://grsuzukipiano.com ./scraped-data --skip=/students/
```

### Generate Next.js Site

```bash
node generator.js <scrapedDataPath> [outputDir]
```

**Example:**
```bash
node generator.js ./scraped-data/scraped-data.json ./generated-nextjs-site
```

### Run Generated Next.js App

```bash
cd generated-nextjs-site
npm install
npm run dev
```

The site will be available at http://localhost:3000

## Test Project

Successfully tested on: https://grsuzukipiano.com

### Generated Site Structure
```
generated-nextjs-site/
├── app/
│   ├── layout.tsx          # Root layout with Header/Footer
│   ├── page.tsx             # Homepage
│   ├── about-suzuki/
│   │   └── page.tsx      # About Suzuki page
│   ├── about-susan/
│   │   └── page.tsx      # About Susan page
│   ├── program/
│   │   └── page.tsx      # Program details page
│   ├── contact/
│   │   └── page.tsx      # Contact page
│   └── globals.css          # Global styles
├── components/
│   ├── Header.tsx           # Navigation header
│   └── Footer.tsx           # Site footer
├── public/
│   └── images/              # Downloaded images
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── postcss.config.mjs
└── next.config.mjs
```

### Preserved Content
✅ All original content from grsuzukipiano.com preserved
✅ Navigation structure maintained
✅ Contact information extracted and displayed
✅ Images downloaded and integrated
✅ Suzuki method details included
✅ Teacher information (Susan Crosser, 40+ years experience)
✅ Studio location and contact details

### Design Features
- Modern gradient hero section
- Clean, readable typography
- Responsive navigation with mobile menu
- Professional color scheme (piano-themed blues)
- Card-based content layout
- Hover effects and smooth transitions
- Accessible HTML semantics

## Project Files

- `scraper.js` - Website scraping script
- `generator.js` - Next.js project generator
- `package.json` - Dependencies for scraper
- `scraped-data/` - Output from scraper
- `generated-nextjs-site/` - Generated Next.js application

## Technologies Used

- Node.js
- Axios (HTTP requests)
- Cheerio (HTML parsing)
- Next.js 15
- React 18
- TypeScript
- Tailwind CSS

## Notes

- The scraper respects robots.txt-like rules and skips common file types
- Images are downloaded and referenced locally
- Navigation is auto-generated from site structure
- The generator creates TypeScript components with proper typing
- All content is wrapped in proper HTML/JSX

## License

MIT
