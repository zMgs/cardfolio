// Only verified public MYP card-art paths, never arbitrary CDN resources.
const pattern=/^https:\/\/img\.mypcards\.com\/img\/[1-9][0-9]{0,2}\/[0-9]+\/([A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+){0,2})\/(?:\1_(?:pt|en|ja|jp|es|fr|de|it|ko|zh|zhs|zht)(?:-[0-9]{9,12})?|[0-9]+_in_1000x1000)\.(?:jpg|jpeg|png|webp)$/;
const documented=/^https:\/\/img\.mypcards\.com\/produtos\/[1-9][0-9]{0,9}_(?:pt|en)\.(?:jpg|jpeg|png|webp)$/;
function image(v){return typeof v==='string'&&v.length<=512&&!/[\s\\]/.test(v)&&(pattern.test(v)||documented.test(v))?v:null;}
module.exports={image};
