'use strict';
// Curated publication copy only; private working notes are not part of the release.
const articles = require('../docs/editorial-release/20261208.json');
const additions = Object.fromEntries(Object.entries(articles).filter(([,article]) => article.published).map(([slug,article]) => [slug,{
 heading:article.heading, title:article.title, description:article.description,
 tag:'Original research · Document review', sections:[], sources:[],
 related:[['Original investigations','/investigations'],['Official sources and archives','/sources'],['Research methodology','/guide#evidence-first']]
}]));
module.exports = {articles,additions};
