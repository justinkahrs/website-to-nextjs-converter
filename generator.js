import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

class NextJSGenerator {
  constructor(scrapedDataPath, outputDir = './generated-nextjs-site') {
    this.scrapedDataPath = scrapedDataPath;
    this.outputDir = outputDir;
    this.data = null;
  }

  async loadScrapedData() {
    this.data = await fs.readJson(this.scrapedDataPath);
    console.log(`Loaded scraped data for: ${this.data.siteName}`);
    console.log(`Pages: ${this.data.pages.length}`);
    console.log(`Images: ${this.data.images.length}`);
  }

  getUrlPath(url) {
    try {
      const urlObj = new URL(url);
      let pathname = urlObj.pathname;

      if (pathname.endsWith('/')) {
        pathname = pathname.slice(0, -1);
      }

      if (pathname === '' || pathname === '/') {
        return '/page';
      }

      if (pathname === '/home') {
        return '/page';
      }

      return `${pathname}/page`;
    } catch (e) {
      return null;
    }
  }

  getPageTitle(url) {
    const page = this.data.pages.find(p => p.url === url);
    if (page && page.title) {
      const cleanTitle = page.title
        .split('|')[0]
        .split('-')[0]
        .split('–')[0]
        .trim();
      return cleanTitle || 'Page';
    }
    return 'Page';
  }

  getHrefFromUrl(url) {
    try {
      const urlObj = new URL(url);
      let pathname = urlObj.pathname;

      if (pathname.endsWith('/')) {
        pathname = pathname.slice(0, -1);
      }

      if (pathname === '/home') {
        return '/';
      }

      return pathname;
    } catch (e) {
      return '#';
    }
  }

  getNavigationPages() {
    const homepage = this.data.pages.find(p =>
      p.url === this.data.pages[0].url &&
      p.navLinks &&
      p.navLinks.length > 0
    );

    if (homepage && homepage.navLinks) {
      return homepage.navLinks
        .filter(link => !link.url.includes('/students/'))
        .map(link => ({
          label: link.text,
          href: this.getHrefFromUrl(link.url),
          isActive: false
        }));
    }

    const mainPages = [
      { url: '/', text: 'Home' },
      { url: '/about-suzuki/', text: 'About Suzuki' },
      { url: '/about-susan/', text: 'About Susan' },
      { url: '/program/', text: 'Program' },
      { url: '/contact/', text: 'Contact' }
    ];

    return mainPages
      .filter(p => this.data.pages.some(page => page.url.includes(p.url) || page.url.endsWith(p.url)))
      .map(p => ({
        label: p.text,
        href: this.getHrefFromUrl(p.url),
        isActive: false
      }));
  }

  async generateProject() {
    console.log(`\nGenerating Next.js project in: ${this.outputDir}`);

    await this.createProjectStructure();
    await this.copyImages();
    await this.generatePackageJson();
    await this.generateConfigFiles();
    await this.generateLayout();
    await this.generatePages();
    await this.generateComponents();

    console.log(`\n✅ Next.js project generated successfully!`);
    console.log(`\nTo run the project:`);
    console.log(`  cd ${this.outputDir}`);
    console.log(`  npm install`);
    console.log(`  npm run dev`);
  }

  async createProjectStructure() {
    const dirs = [
      '',
      'app',
      'public',
      'public/images',
      'components',
      'lib',
      'styles'
    ];

    for (const dir of dirs) {
      await fs.ensureDir(path.join(this.outputDir, dir));
    }
  }

  async copyImages() {
    console.log('\nCopying images...');

    const imagesDir = path.join(path.dirname(this.scrapedDataPath), 'images');

    if (await fs.pathExists(imagesDir)) {
      const files = await fs.readdir(imagesDir);

      for (const file of files) {
        const src = path.join(imagesDir, file);
        const dest = path.join(this.outputDir, 'public', 'images', file);
        await fs.copy(src, dest);
      }

      console.log(`  Copied ${files.length} images`);
    }
  }

  async generatePackageJson() {
    const packageJson = {
      "name": this.data.siteName.toLowerCase().replace(/\s+/g, '-'),
      "version": "0.1.0",
      "private": true,
      "scripts": {
        "dev": "next dev",
        "build": "next build",
        "start": "next start",
        "lint": "next lint"
      },
      "dependencies": {
        "react": "^18.3.1",
        "react-dom": "^18.3.1",
        "next": "^15.1.0"
      },
      "devDependencies": {
        "@types/node": "^20",
        "@types/react": "^18",
        "@types/react-dom": "^18",
        "typescript": "^5",
        "tailwindcss": "^3.4.1",
        "postcss": "^8",
        "autoprefixer": "^10.4.20"
      }
    };

    await fs.writeJson(
      path.join(this.outputDir, 'package.json'),
      packageJson,
      { spaces: 2 }
    );
  }

  async generateConfigFiles() {
    const tsConfig = {
      "compilerOptions": {
        "lib": ["dom", "dom.iterable", "esnext"],
        "allowJs": true,
        "skipLibCheck": true,
        "strict": true,
        "noEmit": true,
        "esModuleInterop": true,
        "module": "esnext",
        "moduleResolution": "bundler",
        "resolveJsonModule": true,
        "isolatedModules": true,
        "jsx": "preserve",
        "incremental": true,
        "plugins": [{ "name": "next" }],
        "paths": { "@/*": ["./*"] }
      },
      "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
      "exclude": ["node_modules"]
    };

    await fs.writeJson(
      path.join(this.outputDir, 'tsconfig.json'),
      tsConfig,
      { spaces: 2 }
    );

    const nextConfig = `/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'grsuzukipiano-cdn.fxbrt.com',
      },
      {
        protocol: 'https',
        hostname: 'grsuzukipiano.com',
      },
    ],
  },
};

export default nextConfig;
`;

    await fs.writeFile(
      path.join(this.outputDir, 'next.config.mjs'),
      nextConfig
    );

    const tailwindConfig = `import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
      },
    },
  },
  plugins: [],
};
export default config;
`;

    await fs.writeFile(
      path.join(this.outputDir, 'tailwind.config.ts'),
      tailwindConfig
    );

    const postcssConfig = `/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};

export default config;
`;

    await fs.writeFile(
      path.join(this.outputDir, 'postcss.config.mjs'),
      postcssConfig
    );

    const globalsCss = `@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --background: #ffffff;
  --foreground: #171717;
}

@media (prefers-color-scheme: dark) {
  :root {
    --background: #0a0a0a;
    --foreground: #ededed;
  }
}

body {
  color: var(--foreground);
  background: var(--background);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
}

@layer utilities {
  .text-balance {
    text-wrap: balance;
  }
}

.piano-gradient {
  background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 50%, #1e3a5f 100%);
}

.piano-card {
  background: white;
  border-radius: 8px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.piano-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 12px rgba(0, 0, 0, 0.15);
}

.prose img {
  max-width: 100%;
  height: auto;
  border-radius: 4px;
}
`;

    await fs.writeFile(
      path.join(this.outputDir, 'app', 'globals.css'),
      globalsCss
    );
  }

  async generateLayout() {
    const layout = `import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import "./globals.css";

export const metadata: Metadata = {
  title: "${this.data.siteName}",
  description: "${this.data.pages[0]?.description || ''}",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <Header />
        <main className="min-h-screen">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
`;

    await fs.writeFile(
      path.join(this.outputDir, 'app', 'layout.tsx'),
      layout
    );
  }

  async generatePages() {
    console.log('\nGenerating pages...');

    const generatedPages = new Set();

    for (const page of this.data.pages) {
      if (page.url.includes('#') || page.url === this.data.pages[0].url + '#content' || page.url === this.data.pages[0].url + '#navigation') {
        continue;
      }

      const pagePath = this.getUrlPath(page.url);
      if (!pagePath || generatedPages.has(pagePath)) continue;

      generatedPages.add(pagePath);
      const pageFile = path.join(this.outputDir, 'app', pagePath + '.tsx');
      await fs.ensureDir(path.dirname(pageFile));

      const pageContent = this.generatePageContent(page);
      await fs.writeFile(pageFile, pageContent);

      console.log(`  Generated: ${pagePath}`);
    }
  }

  generatePageContent(page) {
    const pageTitle = this.getPageTitle(page.url);
    const pageSections = page.sections || [];
    const isHome = page.url === this.data.pages[0].url || page.url.endsWith('/home');

    return `export const metadata = {
  title: "${pageTitle}",
  description: "${page.description || ''}",
};

export default function Page() {
  return (
    <div>
      ${isHome ? this.generateHomepageContent(page, pageSections) : this.generateStandardPageContent(page, pageTitle, pageSections)}
    </div>
  );
}
`;
  }

  generateHomepageContent(page, sections) {
    const introText = this.extractIntroText(sections);

    return `
      <section className="piano-gradient text-white py-20">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl">
            <h1 className="text-4xl md:text-6xl font-bold mb-6">
              Welcome to Grand Rapids Suzuki Piano
            </h1>
            ${introText ? `<p className="text-xl md:text-2xl mb-6 leading-relaxed">
              {${this.escapeForJsx(introText)}}
            </p>` : ''}

            <div className="flex flex-wrap gap-4 mt-8">
              <a
                href="/program"
                className="bg-white text-blue-900 px-8 py-3 rounded-lg font-semibold hover:bg-blue-50 transition"
              >
                Learn more about our Program!
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            ${this.generateSectionsContent(sections, true)}
          </div>
        </div>
      </section>

      <section className="bg-gray-100 py-16">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to Start Your Musical Journey?</h2>
          <p className="text-gray-600 mb-8 max-w-2xl mx-auto">
            Contact Susan Crosser today to schedule your first lesson and discover the joy of music through the Suzuki method.
          </p>
          <a
            href="/contact"
            className="inline-block bg-blue-600 text-white px-8 py-3 rounded-lg font-semibold hover:bg-blue-700 transition"
          >
            Contact Us
          </a>
        </div>
      </section>
    `;
  }

  generateStandardPageContent(page, pageTitle, sections) {
    return `
      <section className="bg-gray-50 py-12">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-8">
              {${this.escapeForJsx(pageTitle)}}
            </h1>

            <div className="bg-white rounded-lg shadow-lg p-8">
              ${this.generateSectionsContent(sections)}
            </div>
          </div>
        </div>
      </section>
    `;
  }

  extractIntroText(sections) {
    for (const section of sections) {
      if (section.content && Array.isArray(section.content)) {
        const paragraph = section.content.find(item =>
          item.type === 'paragraph' &&
          item.text &&
          item.text.length > 50 &&
          !item.text.includes('Home Page') &&
          !item.text.includes('Skip to')
        );
        if (paragraph) {
          return paragraph.text;
        }
      }
    }
    return null;
  }

  generateSectionsContent(sections, isHome = false) {
    if (!sections || sections.length === 0) {
      return '<p className="text-gray-600">Content coming soon...</p>';
    }

    return sections.map((section) => {
      if (!section.content && !section.text) {
        return '';
      }

      let heading = '';
      if (section.type === 'heading' && section.text) {
        const level = section.level || 2;
        const headingClass = level === 1 ? 'text-3xl' : level === 2 ? 'text-2xl' : level === 3 ? 'text-xl' : 'text-lg';

        heading = `<h${level} className="${headingClass} font-bold text-gray-900 mb-4 mt-8">
          {${this.escapeForJsx(section.text)}}
        </h${level}>`;
      }

      let content = '';
      if (section.content && Array.isArray(section.content)) {
        content = section.content.map(item => this.generateContentItem(item, isHome)).join('\n');
      }

      return `
        ${heading}
        <div className="mb-6">
          ${content}
        </div>
      `;
    }).join('\n');
  }

  generateContentItem(item, isHome = false) {
    switch (item.type) {
      case 'paragraph':
        if (item.text && item.text.length > 30) {
          if (item.text.includes('Home Page') || item.text.includes('Skip to') || item.text.includes('Back to top')) {
            return '';
          }
          return `<p className="text-gray-700 leading-relaxed mb-4">
            {${this.escapeForJsx(item.text)}}
          </p>`;
        }
        return '';

      case 'list-item':
        if (item.text && item.text.length > 20 &&
            !item.text.includes('Home Page') &&
            !item.text.includes('Skip to')) {
          return `<li className="text-gray-700 ml-6 list-disc mb-2">
            {${this.escapeForJsx(item.text)}}
          </li>`;
        }
        return '';

      case 'image':
        if (item.src && !item.src.includes('spacer.gif')) {
          const filename = path.basename(item.src).split('?')[0];
          return `<img
            src="/images/${filename}"
            alt="${this.escapeForAttribute(item.alt || 'Image')}"
            className="w-full h-auto rounded-lg my-6"
          />`;
        }
        return '';

      case 'internal-link':
        const href = this.getHrefFromUrl(item.url);
        if (item.text && item.text.length > 20 && !item.text.includes('Home Page')) {
          return `<a href="${href}" className="text-blue-600 hover:text-blue-800 underline">
            {${this.escapeForJsx(item.text)}}
          </a>`;
        }
        return '';

      default:
        return '';
    }
  }

  escapeForJsx(text) {
    if (!text) return '';
    // Escape for JSX - wrap in quotes for proper escaping
    return JSON.stringify(text);
  }

  escapeForAttribute(text) {
    if (!text) return '';
    return text
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  async generateComponents() {
    console.log('\nGenerating components...');

    const header = `'use client';

import Link from 'next/link';
import { useState } from 'react';

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="bg-white shadow-md">
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center py-4">
          <Link href="/" className="text-2xl font-bold text-blue-900">
            GR Suzuki Piano
          </Link>

          <nav className="hidden md:flex space-x-6">
            <Link href="/" className="text-base font-medium text-gray-700 hover:text-blue-600">Home</Link>
            <Link href="/about-suzuki" className="text-base font-medium text-gray-700 hover:text-blue-600">About Suzuki</Link>
            <Link href="/about-susan" className="text-base font-medium text-gray-700 hover:text-blue-600">About Susan</Link>
            <Link href="/program" className="text-base font-medium text-gray-700 hover:text-blue-600">Program</Link>
            <Link href="/contact" className="text-base font-medium text-gray-700 hover:text-blue-600">Contact</Link>
          </nav>

          <button
            className="md:hidden"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>

        {mobileMenuOpen && (
          <nav className="md:hidden pb-4">
            <div className="flex flex-col space-y-2">
              <Link href="/" className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-gray-50" onClick={() => setMobileMenuOpen(false)}>Home</Link>
              <Link href="/about-suzuki" className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-gray-50" onClick={() => setMobileMenuOpen(false)}>About Suzuki</Link>
              <Link href="/about-susan" className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-gray-50" onClick={() => setMobileMenuOpen(false)}>About Susan</Link>
              <Link href="/program" className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-gray-50" onClick={() => setMobileMenuOpen(false)}>Program</Link>
              <Link href="/contact" className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-gray-50" onClick={() => setMobileMenuOpen(false)}>Contact</Link>
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
`;

    await fs.writeFile(
      path.join(this.outputDir, 'components', 'Header.tsx'),
      header
    );

    const footer = `export function Footer() {
  return (
    <footer className="bg-gray-900 text-white py-12">
      <div className="container mx-auto px-4">
        <div className="grid md:grid-cols-3 gap-8">
          <div>
            <h3 className="text-lg font-bold mb-4">About</h3>
            <p className="text-gray-300">
              Teaching piano lessons in Grand Rapids, Michigan for over 40 years using the Suzuki method.
            </p>
          </div>

          <div>
            <h3 className="text-lg font-bold mb-4">Contact</h3>
            <div className="space-y-2 text-gray-300">
              <p>3838 Cordes Avenue, N.W.</p>
              <p>Comstock Park, MI 49321</p>
              <a href="tel:6167844438" className="hover:text-white">(616) 784-4438</a>
              <a href="mailto:suecrosser@gmail.com" className="hover:text-white">suecrosser@gmail.com</a>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-bold mb-4">Quick Links</h3>
            <ul className="space-y-2 text-gray-300">
              <li><a href="/" className="hover:text-white">Home</a></li>
              <li><a href="/about-suzuki" className="hover:text-white">About Suzuki</a></li>
              <li><a href="/about-susan" className="hover:text-white">About Susan</a></li>
              <li><a href="/program" className="hover:text-white">Program</a></li>
              <li><a href="/contact" className="hover:text-white">Contact</a></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-gray-700 mt-8 pt-8 text-center text-gray-400">
          <p>&copy; 2026 Grand Rapids Suzuki Piano. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
`;

    await fs.writeFile(
      path.join(this.outputDir, 'components', 'Footer.tsx'),
      footer
    );
  }
}

const args = process.argv.slice(2);
const scrapedDataPath = args[0] || './scraped-data/scraped-data.json';
const outputDir = args[1] || './generated-nextjs-site';

const generator = new NextJSGenerator(scrapedDataPath, outputDir);
generator.loadScrapedData().then(() => {
  generator.generateProject().catch(console.error);
}).catch(console.error);
