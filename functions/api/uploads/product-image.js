import {json,requireUser} from '../../../lib/auth.js';
import {fail,uid} from '../../../lib/api/common.js';
const TYPES=new Map([['image/jpeg','jpg'],['image/png','png'],['image/webp','webp'],['image/avif','avif']]);
function bucket(env){return env.PRODUCT_IMAGES||env.R2||env.BUCKET||null;}
export async function onRequestPost({request,env}){
  try{
    const user=await requireUser(request,env,['seller','admin']);
    const store=bucket(env);if(!store)return json({error:'Product image storage is not configured.'},503);
    const form=await request.formData();
    const file=form.get('file');
    if(!file||typeof file.stream!=='function')return json({error:'Choose an image file.'},400);
    const ext=TYPES.get(file.type);
    if(!ext)return json({error:'Use a JPG, PNG, WebP or AVIF image.'},415);
    if(file.size<1||file.size>5*1024*1024)return json({error:'Image must be 5 MB or smaller.'},413);
    const key='products/'+user.id+'/'+uid()+'.'+ext;
    await store.put(key,file.stream(),{httpMetadata:{contentType:file.type,cacheControl:'public, max-age=31536000, immutable'}});
    return json({ok:true,key,image_url:'/api/uploads/image?key='+encodeURIComponent(key)},201);
  }catch(error){return fail(error);}
}
