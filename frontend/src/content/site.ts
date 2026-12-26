// Facts about the person and the site. Every page, the structured data, the
// sitemap and the social card read them from here, so each is stated once.
// Experience wording follows the current CVs, which are the source of truth
// for employment facts.

export const SITE = {
  url: "https://www.syedwaleedahmed.me",
  repository: "https://github.com/syed-waleed-ahmed/Portfolio",
  // The day the content was last reviewed. No page shows it: the sitemap and
  // the ProfilePage structured data tell it to search engines.
  updated: "2026-12-26",
} as const;

export interface Language {
  name: string;
  level: "native" | "fluent" | "A2, verso B1";
}

export const PERSON = {
  name: "Syed Waleed Ahmed",
  // Shorter forms people search for, named in the structured data so a search
  // engine ties them to this person. Only words of `name`, never another name;
  // the content tests hold this.
  alternateNames: ["Waleed Ahmed", "Syed Waleed"],
  title: "AI Software Engineer",
  location: "Bologna, Italy",
  email: "syedwaleedahmed9@gmail.com",
  status: "Open to AI, backend and ML engineering roles",
  // As stated on the CVs.
  workAuthorization: "No visa sponsorship required in Italy",
  languages: [
    { name: "English", level: "fluent" },
    { name: "Urdu", level: "native" },
    { name: "Italian", level: "A2, verso B1" },
  ] satisfies Language[],
  degree: "MSc Automation Engineering, University of Bologna, 2026",
  links: {
    github: "https://github.com/syed-waleed-ahmed",
    linkedin: "https://www.linkedin.com/in/syed-waleed-ahmed/",
    huggingface: "https://huggingface.co/syed-waleed-ahmed",
  },
  // The AI Engineer CV in both languages, on Google Drive. A new version goes
  // into the same file there, so that these links stay.
  resumes: {
    en: "https://drive.google.com/file/d/1vpBkN9QZ8j5KovhrcS45EFwFmFAXeA1w/view?usp=sharing",
    it: "https://drive.google.com/file/d/1DS_xHFVAXvodxKPrnErfGY63_6f6TJe6/view?usp=sharing",
  },
} as const;

// The sections of the home page, in order: what a recruiter reads first is the
// present and the previous job, then the work itself. The dock and the page
// both read this list.
export const SECTIONS = [
  { id: "experience", label: "Experience" },
  { id: "work", label: "Work" },
  { id: "about", label: "About" },
  { id: "contact", label: "Contact" },
] as const;
