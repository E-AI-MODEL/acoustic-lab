// Generate the actual shader and mesh code from the original fixed-scene atelier.
export function generateRenderer(source){
 const cut=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);if(i<0||j<=i)throw Error('Atelier source markers missing: '+a);return source.slice(i,j);};
 const replace=(s,a,b)=>{if(!s.includes(a))throw Error('Atelier shader marker missing: '+a);return s.replace(a,b);};
 let vertex=cut('const vertex=','const fragment=');
 vertex=replace(vertex,'(cz-17.)/20.','(cz-uDist)/uDist');
 let fragment=cut('const fragment=','function shader(');
 fragment=replace(fragment,'uniform vec2 uWindow;','uniform vec2 uWindow;\nuniform vec2 uRoomSize;');
 fragment=replace(fragment,'float y=(6.-pos.y);','float y=(uRoomSize.y-pos.y);');
 fragment=replace(fragment,'float edge=min(min(pos.x,8.-pos.x),min(pos.y,6.-pos.y));','float edge=min(min(pos.x,uRoomSize.x-pos.x),min(pos.y,uRoomSize.y-pos.y));');
 return '// Generated from studio.js; do not edit.\nexport function createAtelierCore(gl){\n'+cut('const sub=','const clamp=')+vertex+fragment+cut('function shader(','const pr=')+
 'const pr=gl.createProgram();gl.attachShader(pr,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(pr,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);\n'+
 'const u=Object.fromEntries(["Target","R","U","F","Size","Dist","Grow","Persp","Depth","Surface","Color","Map","Window","RoomSize","PanelShift","Draft","Foot[0]"].map(x=>[x,gl.getUniformLocation(pr,"u"+x)]));\n'+cut('function mesh(verts){','const scenes=')+
 'return {pr,u,mesh,faces,rect,box,object,cube,sub,add,multiply,cross,dot,normal};}\n';
}
