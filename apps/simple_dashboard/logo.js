'use strict';
// Native drawing commands also work on renderers without pixel image support.
module.exports = function emblem(cv,x,y) {
    const stripe = (a,b,c,d,top,bottom,color) => cv.quad([
        [x+a,y+top],[x+b,y+top],[x+c,y+bottom],[x+d,y+bottom]
    ],color);
    const colors = [['#98caff','#4390ce'],['#195788','#002349'],['#f04c48','#d81614']];
    colors.forEach(([light,dark],i)=>{
        const a=35+i*22;
        stripe(a,a+22,a+11,a-11,0,18,light);
        stripe(a-11,a+11,a-13,a-35,18,57,dark);
    });
    stripe(103,125,94,68,0,57,'#e1e3e5');
    stripe(106,125,125,105,0,57,'#d3d5d7');
    stripe(136,156,125,105,0,57,'#eceef0');
    stripe(136,157,157,136,0,57,'#d3d5d7');
};
