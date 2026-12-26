// Only verified public MYP card-art paths, never arbitrary CDN resources.
const pattern=/^https:\/\/img\.mypcards\.com\/img\/(?:1|2|12)\/[0-9]+\/([A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+){0,2})\/(?:\1_(?:pt|en)(?:-[0-9]{9,12})?|[0-9]+_in_1000x1000)\.(?:jpg|jpeg|png|webp)$/;
function image(v){return typeof v==='string'&&v.length<=512&&!/[\s\\]/.test(v)&&pattern.test(v)?v:null;}
module.exports={image};
