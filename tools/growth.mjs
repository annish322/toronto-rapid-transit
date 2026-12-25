// Pages that bring people in and back: stories/, updates/ (with its feed) and partners/. Called by build.mjs.
import fs from "fs";import path from "path";import vm from "vm";
import {ISSUES,issueBody} from "./updates.mjs";
export function growth({src,R,F,X,shell,write,crumbs,esc,fmt,slug,SITE,VER,opened}){
 // ---- stories: the same ARTS list the home page uses, so the words live in one place ----
 const lit=(n,o,c)=>{const i=src.indexOf(`const ${n}=${o}`);if(i<0)throw new Error("no "+n);return src.slice(i+n.length+7,src.indexOf(c,i)+1)};
 const box={opened};for(const n of ["ERA","LOOK","DEEP"])box[n]=vm.runInNewContext("("+lit(n,"{","};\n")+")");box.FACTS=vm.runInNewContext("("+lit("FACTS","[","];\n")+")");
 const A=vm.runInNewContext(lit("ARTS","[","\n ].filter(").trimEnd().replace(/\n?\s*$/,"")+"\n]",box),plain=h=>String(h).replace(/<[^>]+>/g,"");
 for(const a of A){if(!a.body||!a.body.every(Boolean))throw new Error("story without text: "+a.id);
  const url=`stories/${a.id}.html`,at=a.stn||a.st.find(n=>X.PHOTO[n]),st=[...new Set(a.st)];
  write(url,shell({url,nav:"Research",title:a.title,desc:a.list?"Facts about Toronto’s subway, light rail and GO network, from its first line in 1954 to the lines that opened most recently.":plain(a.body[0]),
   ld:{"@context":"https://schema.org","@graph":[crumbs([["Home",""],["Stories","stories/"],[a.title,url]]),{"@type":"Article",headline:a.title,url:SITE+url,author:{"@type":"Organization",name:"Toronto Rapid Transit Explorer",url:SITE}}]},
   body:`<main class="pg pl"><p class="crumb"><a href="../">Home</a> / <a href="./">Stories</a> / ${esc(a.cat)}</p>${at?X.shot(X.PHOTO[at],{eager:1,alt:at+" station",cap:esc(at)+" station."}):""}
<div class="pt1"><h1>${esc(a.title)}</h1></div>
${a.list?`<ul>${a.body.map(f=>`<li>${esc(plain(f))}</li>`).join("")}</ul>`:`<div class="prose">${a.body.map(p=>`<p>${esc(plain(p))}</p>`).join("")}</div>`}
${st.length?`<h2>Stations in this story</h2><ul class="cols">${st.map(n=>`<li><a href="../stations/${slug(n)}.html">${esc(n)}</a></li>`).join("")}</ul>`:""}
<h2>More stories</h2><ul class="cols">${A.filter(b=>b!==a).map(b=>`<li><a href="${b.id}.html">${esc(b.title)}</a></li>`).join("")}</ul>
<p class="nt">Written from this site’s station and history notes. See <a href="../#about">sources and methods</a>.</p></main>`}))}
 write("stories/",shell({url:"stories/",nav:"Research",title:"Stories from Toronto’s subway, light rail and stations",desc:"How Toronto’s subway was built, from the first line in 1954 to the light rail lines that opened in 2025 and 2026, and the station at Queen that was never used.",ld:{"@context":"https://schema.org",...crumbs([["Home",""],["Stories","stories/"]])},
  body:`<main class="pg"><p class="crumb"><a href="../">Home</a> / Stories</p><h1>How the network was built</h1><p class="dek">Short histories of Toronto’s lines and stations.</p><ul class="more">${A.map(a=>`<li><a href="${a.id}.html">${esc(a.title)}</a><span>${esc(a.cat)}</span></li>`).join("")}</ul><p><a href="../#discover">See the interactive timeline</a></p></main>`}));

 // ---- monthly update ----
 const FEED='<link rel="alternate" type="application/rss+xml" title="Toronto transit monthly update" href="feed.xml">',P=X.PROJECTS;
 ISSUES.forEach((i,n)=>{const url=`updates/${i.id}.html`,prev=ISSUES[n+1];i.items.forEach(x=>{if(!x[2]?.[1]||(x[3]&&!P.some(p=>p.slug===x[3])))throw new Error("update item needs a source and a real project: "+x[0])});
  write(url,shell({url,nav:"Research",head:FEED,title:`Toronto transit update, ${i.t}`,desc:i.lead,src:"Development applications: City of Toronto Open Data.",
   ld:{"@context":"https://schema.org","@graph":[crumbs([["Home",""],["Monthly update","updates/"],[i.t,url]]),{"@type":"Article",headline:`Toronto transit update, ${i.t}`,datePublished:i.day,url:SITE+url,author:{"@type":"Organization",name:"Toronto Rapid Transit Explorer",url:SITE}}]},
   body:`<main class="pg"><p class="crumb"><a href="../">Home</a> / <a href="./">Monthly update</a> / ${i.t}</p><h1>What changed in ${i.t}</h1><p class="dek">${esc(i.lead)}</p>${issueBody(i,P,fmt)}
${prev?`<p><a href="${prev.id}.html">Previous: ${prev.t}</a></p>`:""}<p class="nt">Follow with any feed reader: <a href="feed.xml">RSS feed</a>.</p></main>`}))});
 write("updates/",shell({url:"updates/",nav:"Research",head:FEED,title:"Toronto transit and development: monthly update",desc:"What changed each month on Toronto’s subway, light rail and GO projects, and the largest new housing applications, with a source for every item.",ld:{"@context":"https://schema.org",...crumbs([["Home",""],["Monthly update","updates/"]])},
  body:`<main class="pg"><p class="crumb"><a href="../">Home</a> / Monthly update</p><h1>What changed on Toronto transit</h1><p class="dek">Construction milestones, public reports and large new building applications. Every item links to its source.</p>
${ISSUES.map(i=>`<section class="find"><h2><a href="${i.id}.html">${i.t}</a></h2><div><p>${esc(i.lead)}</p><ul>${i.items.map((x,n)=>`<li><a href="${i.id}.html#n${n+1}">${esc(x[0])}</a></li>`).join("")}</ul></div></section>`).join("")}
<h2>Get the next one</h2><p>Add the <a href="feed.xml">RSS feed</a> to a feed reader and each issue appears there. It needs no email address. For the status of every project, see <a href="../infrastructure/">transit projects</a>.</p></main>`}));
 fs.writeFileSync(path.join(R,"updates/feed.xml"),`<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Toronto transit monthly update</title><link>${SITE}updates/</link><atom:link href="${SITE}updates/feed.xml" rel="self" type="application/rss+xml"/><description>What changed on Toronto’s transit projects and large developments</description><language>en-ca</language>\n${ISSUES.map(i=>`<item><title>${i.t}</title><link>${SITE}updates/${i.id}.html</link><guid>${SITE}updates/${i.id}.html</guid><pubDate>${new Date(i.day+"T12:00:00Z").toUTCString()}</pubDate><description>${esc(i.lead)}</description></item>`).join("\n")}\n</channel></rss>\n`);

 // ---- partners: a free card for other websites ----
 write("partners/",shell({url:"partners/",nav:"",js:"partners",title:"Add Toronto transit facts to your website, free",desc:"A free card for any Toronto station or neighbourhood: transit, walkable amenities and proposed homes. Copy one line of code into your website.",ld:{"@context":"https://schema.org",...crumbs([["Home",""],["Use it on your site","partners/"]])},src:"Walking network, census and development records: City of Toronto Open Data.",
  body:`<main class="pg"><p class="crumb"><a href="../">Home</a> / Use it on your site</p><h1>Put a neighbourhood card on your website</h1><p class="dek">Free for business associations, community groups, schools, newsrooms and agents. Choose a place, then copy the code.</p>
<div class="duo"><div><p><label for="pk"><b>Station or neighbourhood</b></label><br><select id="pk" class="psel"><option value="s=union">Union station</option></select></p><p><label for="pc"><b>Code for your page</b></label><br><textarea id="pc" class="pcode" rows="6" readonly spellcheck="false"></textarea></p><p><button class="btn" type="button" id="pb">Copy the code</button> <span id="pm" role="status"></span></p></div><div id="pv"></div></div>
<h2>What you can rely on</h2><ul><li>It is free, with no account, no ads and no tracking code. The card is served by GitHub Pages.</li><li>The figures change when we refresh the City’s data, so your page stays current without any work.</li><li>Please keep the source line on the card. The City’s open data licence asks for it.</li><li>We cannot promise it will always be online. This is an independent project, not a City or TTC service.</li></ul>
<h2>Quoting a figure</h2><p>You are welcome to quote our figures in articles and research. Please link to the page the figure came from and give the date you read it. <a href="../#about">Sources and methods</a> explains how each one is measured. Photos belong to their photographers and have their own licences.</p>
<h2>Working together</h2><p>We are not taking partnership requests yet. The card and the <a href="../updates/">monthly update</a> are free to use in the meantime.</p></main>`}));
}
