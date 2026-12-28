// The stories. Their words come from the station and history notes in index.html, so each lives in one place. Used by growth.mjs.
export const stories=({ERA,LOOK,DEEP,FACTS,opened})=>[
 {id:"first-subway",cat:"History",title:"Canada’s first subway",yr:"1954",stn:"Eglinton",c:"var(--l1)",body:[ERA["1|1954"],LOOK["1|1954"]],st:opened("1",1954),next:"Line 1 Yonge–University"},
 {id:"union-station",cat:"Architecture",title:"Union Station: a 1927 landmark above a 1954 subway",stn:"Union",c:"var(--l1)",body:DEEP["Union"],st:["Union","St Andrew","King"]},
 {id:"the-u-shape",cat:"History",title:"How the University line made the U",yr:"1963",c:"var(--l1)",body:[ERA["1|1963"],LOOK["1|1963"]],st:opened("1",1963)},
 {id:"unfinished-queen",cat:"Underground",title:"Queen: the station with a level for a line that never came",stn:"Queen",c:"var(--l1)",body:DEEP["Queen"].slice(0,2),st:["Queen","Osgoode","TMU"]},
 {id:"second-subway",cat:"History",title:"The Bloor–Danforth line, Toronto’s second subway",yr:"1966",c:"var(--l2)",body:[ERA["2|1966"],LOOK["2|1966"]],st:opened("2",1966)},
 {id:"new-light-rail",cat:"Major developments",title:"Lines 5 and 6: Toronto’s new light rail",yr:"2026",c:"var(--l5)",body:[ERA["5|2026"],ERA["6|2025"]],st:["Mount Dennis","Kennedy","Finch West"]},
 {id:"network-facts",cat:"Facts",title:"Toronto’s network in facts",yr:"Facts",c:"var(--accent)",body:FACTS,list:true,st:[]}
];
