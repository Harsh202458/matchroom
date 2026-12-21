export const SCRAPER_CONFIG = {
  linkedin: {
    actorId: process.env.APIFY_LINKEDIN_ACTOR || 'harvestapi/linkedin-profile-scraper',
    timeoutSecs: 35,
  },
  instagram: {
    actorId: process.env.APIFY_INSTAGRAM_ACTOR || 'apify/instagram-profile-scraper',
    timeoutSecs: 35,
  },
};
