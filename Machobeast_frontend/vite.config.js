import { defineConfig,loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
export default defineConfig(({mode})=>{
  const env=loadEnv(mode,process.cwd(),'VITE_');
  const site=env.VITE_SITE_URL;
  const plugins=[react()];
  if(site){
    const canonical=new URL(site);
    if(canonical.protocol!=='https:'||canonical.username||canonical.password||canonical.pathname!=='/'||canonical.search||canonical.hash)throw new Error('VITE_SITE_URL must be a public HTTPS origin');
    plugins.push({name:'machobeast-sitemap',generateBundle(){
      // Only known public storefront routes; generate product entries from verified live catalog later.
      const routes=['/','/shop','/brands'];
      this.emitFile({type:'asset',fileName:'sitemap.xml',source:'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+routes.map(p=>'<url><loc>'+new URL(p,canonical).href+'</loc></url>').join('')+'</urlset>\n'});
    }});
  }
  return {plugins,resolve:{alias:{'@':path.resolve(__dirname,'./src')}},server:{port:5173,proxy:{'/api':{target:'http://localhost:5000',changeOrigin:true,secure:false}}}};
});
