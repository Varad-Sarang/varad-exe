export type ServicePackage = {
  id: string;
  category: "Video Editing" | "Website Development";
  title: string;
  price: string;
  summary: string;
  includes: string[];
  detail?: string;
};

export const servicePackages: ServicePackage[] = [
  { id: "video-basic", category: "Video Editing", title: "Basic Edit", price: "₹300+", summary: "A clean, watchable cut for everyday content.", includes: ["Basic cuts and trimming", "Music synchronisation", "Simple transitions", "Basic colour correction", "1080p export"] },
  { id: "video-beat-sync", category: "Video Editing", title: "Beat Sync Edit", price: "₹500+", summary: "Punchy pacing built around the soundtrack.", includes: ["Beat-synchronised cuts", "Dynamic transitions", "Speed ramps", "Music and sound effects", "Basic colour grading"] },
  { id: "video-cinematic", category: "Video Editing", title: "Cinematic Edit", price: "₹800+", summary: "A considered edit with a stronger visual arc.", includes: ["Cinematic storytelling", "Advanced transitions", "Colour grading", "Sound design", "Speed ramping", "Cinematic effects"] },
  { id: "video-pro", category: "Video Editing", title: "Advanced / Professional Edit", price: "₹1,200+", summary: "More involved post-production and bespoke direction.", includes: ["Advanced visual effects", "Motion graphics", "Masking and tracking", "Detailed sound design", "Advanced colour grading", "Custom creative direction"] },
  { id: "video-custom", category: "Video Editing", title: "Custom Projects", price: "Let’s discuss", summary: "For a brief that needs its own shape and quote.", includes: ["Event aftermovies", "Travel films", "Promotional videos", "Brand advertisements", "Special creative projects"] },
  { id: "web-landing", category: "Website Development", title: "Landing Page", price: "₹2,000+", summary: "One focused page designed to make the next step clear.", includes: ["Single-page website", "Responsive layout", "Modern UI", "Basic animations", "Contact section"] },
  { id: "web-portfolio", category: "Website Development", title: "Portfolio Website", price: "₹4,000+", summary: "A polished home for your story, work, and contact details.", includes: ["Multi-section portfolio", "Responsive design", "Project showcase", "About and contact sections", "Modern animations"] },
  { id: "web-business", category: "Website Development", title: "Business Website", price: "₹7,000+", summary: "A multi-page site that makes your services easy to explore.", includes: ["Multiple pages", "Business-focused UI", "Service sections", "Contact forms", "Responsive design", "Basic SEO setup"] },
  { id: "web-custom", category: "Website Development", title: "Custom Web Applications", price: "Let’s discuss", summary: "Custom product work scoped around your users and systems.", includes: ["Custom frontend", "Backend integration", "Database integration", "Authentication", "APIs", "Admin dashboards", "Custom functionality"] },
];
