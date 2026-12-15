import {detectCorners} from './lib/photo-features.mjs';
self.onmessage=e=>{try{const {rgba,width,height}=e.data;self.postMessage({corners:detectCorners(new Uint8ClampedArray(rgba),width,height)});}catch(err){self.postMessage({error:err.message});}};
