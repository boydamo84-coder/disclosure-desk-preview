'use strict';
// Netlify publishes only from the reviewed production branch.
// This check is a second defence: Netlify's UI branch selection must also stay on production.
// Does not block safe local or GitHub Actions preview builds.
const netlify=String(process.env.NETLIFY||'').toLowerCase()==='true';
const context=process.env.CONTEXT||'';
const branch=process.env.BRANCH||'';
if(netlify&&context==='production'&&branch!=='production'){
  throw new Error('Blocked public Netlify build: expected BRANCH=production, got '+JSON.stringify(branch||'(missing)'));
}

if(netlify&&branch==='feature/research-collaboration-20261126'){
  throw new Error('Research & Collaboration candidate builds run in GitHub Actions only.');
}

if(netlify&&branch==='feature/experience-discovery-20261127'){
 throw new Error('Experience & Discovery candidate tests run in GitHub Actions only.');
}

if(netlify&&branch==='feature/become-investigator-20261127'){
 throw new Error('Become the Investigator candidate tests run in GitHub Actions only.');
}

if(netlify&&branch==='feature/news-pagination-20261127'){
 throw new Error('News pagination candidate tests run in GitHub Actions only.');
}

if(netlify&&branch==='fix/news-pager-full-width-20261127'){
 throw new Error('News pager layout candidate tests run in GitHub Actions only.');
}

if(netlify&&[branch,process.env.HEAD].includes('feature/issue-22-final-launch-polish')){
 throw new Error('Issue #22 candidate is restricted to isolated testing.');
}

if (netlify && [branch, process.env.HEAD].includes('fix/issue22-mobile-nav-polish-20261127')) {
  throw new Error('Mobile navigation polish candidate is restricted to isolated testing.');
}

if (netlify && [branch, process.env.HEAD].includes('feature/brand-public-sharing-20261127')) {
  throw new Error('Public sharing candidate is restricted to isolated testing.');
}

if (netlify && [branch, process.env.HEAD].includes('feature/share-identifiable-previews-20261127')) {
  throw new Error('Share-title candidate is restricted to isolated testing.');
}

if (netlify && [branch, process.env.HEAD].includes('feature/seo-keyword-launch-20261128')) {
  throw new Error('SEO keyword launch candidate is restricted to isolated testing.');
}

if(netlify&&[branch,process.env.HEAD].some(value=>['feature/baass-document-reader-20261128','fix/baass-source-links-20261128'].includes(value))){
 throw new Error('BAASS document reader candidate is restricted to isolated testing.');
}

if (netlify && [branch,process.env.HEAD].includes('feature/archive-evidence-20261201')) {
 throw new Error('Archive research candidate is restricted to isolated testing.');
}

if(netlify&&[branch,process.env.HEAD].some(b=>['feature/video-community-usability-20261201','feature/video-community-round2-20261201'].includes(b))){throw new Error('Video and community usability candidate is restricted to isolated testing.')}

if(netlify&&[branch,process.env.HEAD].includes('fix/security-hardening-20261205')){throw new Error('Security hardening candidate is restricted to isolated testing.')}

// This staging branch is deliberately GitHub-QA-only, never a Netlify preview.
if(netlify&&[branch,process.env.HEAD].includes('release/archive-research-20261206'))throw Error('Archive release candidate: local/GitHub QA only.');
