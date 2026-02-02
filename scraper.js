import axios from 'axios';
import * as cheerio from 'cheerio';
import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

class WebsiteScraper {
  constructor(baseUrl, outputDir = './scraped-data', skipPaths = []) {
    this.baseUrl = new URL(baseUrl);
    this.domain = this.baseUrl.origin;
    this.outputDir = outputDir;
    this.skipPaths = skipPaths.map(p => new URL(p, this.domain).pathname);
    this.visited = new Set();
    this.scrapedData = {
      siteName: '',
      pages: [],
      images: [],
      stylesheets: [],
      scripts: []
    };
    this.userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36';
  }

  normalizeUrl(url) {
    try {
      const u = new URL(url, this.domain);
      return u.href;
    } catch (e) {
      return null;
    }
  }

  shouldSkip(url) {
    const urlObj = new URL(url);
    const pathname = urlObj.pathname;

    // Skip auth-locked paths
    if (this.skipPaths.some(skip => pathname.startsWith(skip))) {
      return true;
    }

    // Skip file extensions we don't want
    const skipExtensions = ['.pdf', '.zip', '.doc', '.docx', '.xls', '.xlsx'];
    const ext = path.extname(pathname).toLowerCase();
    if (skipExtensions.includes(ext)) {
      return true;
    }

    // Skip non-HTML pages
    if (pathname.match(/\.(jpg|jpeg|png|gif|svg|ico|css|js)$/i)) {
      return true;
    }

    return false;
  }

  isInternalUrl(url) {
    try {
      const u = new URL(url);
      return u.origin === this.domain;
    } catch (e) {
      return false;
    }
  }

  async fetchPage(url) {
    try {
      const response = await axios.get(url, {
        headers: { 'User-Agent': this.userAgent },
        timeout: 30000,
        maxRedirects: 5
      });
      return response;
    } catch (error) {
      console.error(`Error fetching ${url}:`, error.message);
      return null;
    }
  }

  extractPageData(url, html) {
    const $ = cheerio.load(html);

    // Extract basic page info
    const title = $('title').text() || $('h1').first().text() || 'Untitled';
    const description = $('meta[name="description"]').attr('content') || '';
    const keywords = $('meta[name="keywords"]').attr('content') || '';

    // Extract structured content
    const content = {
      url: url,
      title: title.trim(),
      description: description.trim(),
      keywords: keywords.trim(),
      html: html,
      sections: []
    };

    // Extract page sections by heading structure
    const headings = $('h1, h2, h3, h4, h5, h6');
    const mainContent = $('main, article, .content, #content, #main').first();
    const contentRoot = mainContent.length ? mainContent : $('body');

    // Extract text content in a structured way
    const sections = [];
    let currentSection = { type: 'intro', content: [] };

    contentRoot.find('*').each((i, el) => {
      const $el = $(el);
      const tagName = el.tagName.toLowerCase();

      // Handle headings
      if (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(tagName)) {
        if (currentSection.content.length > 0) {
          sections.push(currentSection);
        }
        currentSection = {
          type: 'heading',
          level: parseInt(tagName.charAt(1)),
          text: $el.text().trim(),
          html: $el.html(),
          content: []
        };
      }
      // Handle paragraphs and lists
      else if (['p', 'li', 'blockquote'].includes(tagName)) {
        const text = $el.text().trim();
        if (text && !text.match(/^\s*$/)) {
          currentSection.content.push({
            type: tagName === 'li' ? 'list-item' : 'paragraph',
            text: text,
            html: $el.html()
          });
        }
      }
      // Handle images
      else if (tagName === 'img') {
        const src = $el.attr('src');
        const alt = $el.attr('alt') || '';
        if (src) {
          const fullSrc = new URL(src, url).href;
          if (this.isInternalUrl(fullSrc)) {
            currentSection.content.push({
              type: 'image',
              src: fullSrc,
              alt: alt
            });
          }
        }
      }
      // Handle links
      else if (tagName === 'a') {
        const href = $el.attr('href');
        const text = $el.text().trim();
        if (href && text) {
          const fullHref = new URL(href, url).href;
          if (this.isInternalUrl(fullHref)) {
            currentSection.content.push({
              type: 'internal-link',
              text: text,
              url: fullHref
            });
          }
        }
      }
    });

    if (currentSection.content.length > 0 || currentSection.text) {
      sections.push(currentSection);
    }

    content.sections = sections;

    // Extract links for crawling
    const links = new Set();
    $('a[href]').each((i, el) => {
      const href = $(el).attr('href');
      const fullUrl = this.normalizeUrl(href);
      if (fullUrl && this.isInternalUrl(fullUrl) && !this.shouldSkip(fullUrl)) {
        links.add(fullUrl);
      }
    });

    // Extract images
    const images = [];
    $('img[src]').each((i, el) => {
      const src = $(el).attr('src');
      const alt = $(el).attr('alt') || '';
      const fullSrc = new URL(src, url).href;
      if (this.isInternalUrl(fullSrc)) {
        images.push({
          src: fullSrc,
          alt: alt,
          filename: this.getImageFilename(fullSrc)
        });
      }
    });

    // Extract navigation
    const navLinks = [];
    $('nav a, .nav a, .navigation a, .menu a').each((i, el) => {
      const $el = $(el);
      const href = $el.attr('href');
      const text = $el.text().trim();
      if (href && text) {
        const fullHref = new URL(href, url).href;
        navLinks.push({
          text: text,
          url: fullHref
        });
      }
    });

    content.links = Array.from(links);
    content.images = images;
    content.navLinks = navLinks;

    // Extract contact info
    const contactInfo = this.extractContactInfo($);
    if (Object.keys(contactInfo).length > 0) {
      content.contactInfo = contactInfo;
    }

    return content;
  }

  extractContactInfo($) {
    const info = {};

    // Extract phone numbers
    const phoneText = $('body').text();
    const phoneMatches = phoneText.match(/\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g);
    if (phoneMatches) {
      info.phones = [...new Set(phoneMatches)];
    }

    // Extract email addresses
    const emailMatches = phoneText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
    if (emailMatches) {
      info.emails = [...new Set(emailMatches)];
    }

    // Extract addresses
    const addressPatterns = [
      /(\d+\s+[A-Z][a-z]+\s+(?:St|Ave|Blvd|Rd|Dr|Lane|Way|Court|Circle|Place|Road|Drive|Avenue|Street|Boulevard)\b[^.]*?MI\s+\d{5})/gi,
      /(\d+\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s+(?:St|Ave|Blvd|Rd|Dr|Lane|Way|Court|Circle|Place|Road|Drive|Avenue|Street|Boulevard)\b[^.]*?\d{5})/gi
    ];

    for (const pattern of addressPatterns) {
      const matches = $('body').html().match(pattern);
      if (matches) {
        info.addresses = [...new Set(matches.map(m => m.replace(/\s+/g, ' ').trim()))];
        break;
      }
    }

    return info;
  }

  getImageFilename(url) {
    const urlObj = new URL(url);
    let pathname = urlObj.pathname;
    if (pathname === '/' || pathname === '') {
      return 'image-' + Date.now();
    }
    const filename = path.basename(pathname);
    return filename || 'image-' + Date.now();
  }

  async downloadImage(url, filename) {
    try {
      const response = await axios.get(url, {
        responseType: 'arraybuffer',
        headers: { 'User-Agent': this.userAgent },
        timeout: 30000
      });

      const ext = path.extname(url).split('?')[0] || '.png';
      const safeFilename = filename.replace(/[^a-zA-Z0-9.-]/g, '_');
      const filepath = path.join(this.outputDir, 'images', safeFilename + ext);

      await fs.ensureDir(path.dirname(filepath));
      await fs.writeFile(filepath, response.data);

      return {
        originalUrl: url,
        localPath: filepath,
        filename: safeFilename + ext,
        size: response.data.length,
        mimeType: response.headers['content-type']
      };
    } catch (error) {
      console.error(`Error downloading image ${url}:`, error.message);
      return null;
    }
  }

  async crawl(url) {
    const normalizedUrl = this.normalizeUrl(url);
    if (!normalizedUrl || this.visited.has(normalizedUrl)) {
      return;
    }

    console.log(`Crawling: ${normalizedUrl}`);
    this.visited.add(normalizedUrl);

    const response = await this.fetchPage(normalizedUrl);
    if (!response) {
      return;
    }

    const pageData = this.extractPageData(normalizedUrl, response.data);
    this.scrapedData.pages.push(pageData);

    // Set site name from homepage
    if (this.scrapedData.pages.length === 1) {
      this.scrapedData.siteName = pageData.title.split('|')[0].trim() || path.basename(this.baseUrl.pathname) || 'Website';
    }

    // Collect all images
    pageData.images.forEach(img => {
      if (!this.scrapedData.images.find(i => i.src === img.src)) {
        this.scrapedData.images.push(img);
      }
    });

    // Crawl linked pages
    for (const link of pageData.links) {
      await this.crawl(link);
    }
  }

  async scrape() {
    console.log(`Starting scrape of: ${this.domain}`);
    console.log(`Output directory: ${this.outputDir}`);
    console.log(`Skipping paths: ${this.skipPaths.join(', ') || 'none'}`);

    await fs.ensureDir(this.outputDir);
    await fs.ensureDir(path.join(this.outputDir, 'images'));

    await this.crawl(this.baseUrl.href);

    // Download images
    console.log(`\nDownloading ${this.scrapedData.images.length} images...`);
    const downloadedImages = [];
    for (const img of this.scrapedData.images) {
      const downloaded = await this.downloadImage(img.src, img.filename);
      if (downloaded) {
        downloadedImages.push(downloaded);
      }
    }

    // Update page data with local image paths
    this.scrapedData.pages.forEach(page => {
      page.images = page.images.map(img => {
        const downloaded = downloadedImages.find(d => d.originalUrl === img.src);
        if (downloaded) {
          return { ...img, localPath: downloaded.localPath, filename: downloaded.filename };
        }
        return img;
      });
    });

    this.scrapedData.downloadedImages = downloadedImages;

    // Save scraped data
    const outputPath = path.join(this.outputDir, 'scraped-data.json');
    await fs.writeJson(outputPath, this.scrapedData, { spaces: 2 });

    console.log(`\nScrape complete!`);
    console.log(`- Pages scraped: ${this.scrapedData.pages.length}`);
    console.log(`- Images downloaded: ${downloadedImages.length}`);
    console.log(`- Data saved to: ${outputPath}`);

    return this.scrapedData;
  }
}

// CLI interface
const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Usage: node scraper.js <url> [outputDir] [--skip path1,path2,...]');
  process.exit(1);
}

const url = args[0];
const outputDir = args[1] || './scraped-data';
const skipPathsArg = args.find(arg => arg.startsWith('--skip='));

let skipPaths = [];
if (skipPathsArg) {
  skipPaths = skipPathsArg.split('=')[1].split(',');
}

const scraper = new WebsiteScraper(url, outputDir, skipPaths);
scraper.scrape().catch(console.error);
