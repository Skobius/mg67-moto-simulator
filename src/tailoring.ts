import * as T from 'three'
import {canvasMap} from './graphics.ts'

// Pattern coordinates are millimetres on the flat, standing suit. The vertex
// shader passes the rest position, so patches follow the folds during skinning.
function tailoring(){
  const pattern=canvasMap(512,1024,c=>{
    c.scale(.512,.512);c.translate(500,1000)
    const black='#13161d',red='#cb3323',silver='#c5c6bf',grey='#484d54'
    c.fillStyle='#30343c';c.fillRect(-500,-1000,1000,2000)
    function path(colour:string,points:number[][],width=0){
      c.beginPath()
      for(const [x,y] of points)c.lineTo(x,-y)
      if(width){c.strokeStyle=colour;c.lineWidth=width;c.stroke()}
      else{c.closePath();c.fillStyle=colour;c.fill()}
    }
    function band(y:number,h:number,tone:string,x=0,w=500){
      c.fillStyle=tone;c.fillRect(x,-y,w,h)
    }
    for(const k of [-1,1]){
      c.save();c.scale(k,1)
      // Chin, neck roll and helmet striping.
      band(970,351,'#21252e')
      band(695,80,black)
      path(red,[[10,959],[30,911],[81,872],[124,857],[130,831],[72,857],[18,904],[0,956]])
      path(silver,[[60,954],[82,913],[124,883],[126,878],[73,908],[42,949]])
      path(red,[[0,737],[48,738],[134,761],[130,730],[33,699],[0,699]])
      path(silver,[[0,691],[46,693],[129,722]],5)
      // Shoulder panels, piping and the back protector.
      path('#191c22',[[0,665],[96,645],[190,627],[214,574],[143,541],[126,253],[72,163],[0,170]])
      path(grey,[[76,639],[163,631],[259,594],[256,530],[145,541],[110,579]])
      path(black,[[146,624],[220,609],[312,559],[321,451],[197,467],[172,565]])
      path(silver,[[100,602],[153,589],[193,565],[206,511]],5)
      path('#53565c',[[141,545],[133,354],[106,247],[64,202]],5)
      path('#171920',[[129,511],[124,353],[91,202]],8)
      for(let j=0;j<7;j++){
        const y=412-j*21
        path('#31343c',[[0,y],[107-j*3,y+14],[100-j*3,y-2],[0,y-16]])
      }
      band(192,28,black,0,180);band(185,4,grey,0,171)
      band(133,78,'#24252c',0,200);band(104,27,black,0,186)
      path(black,[[149,294],[186,410],[216,314],[190,137],[127,134]])
      // Sleeve band, articulated elbows and glove gauntlets.
      path(red,[[197,507],[310,473],[323,420],[192,460]])
      path(silver,[[197,441],[323,404]],9)
      path(black,[[192,418],[330,380]],8)
      path(black,[[237,351],[276,373],[338,351],[408,330],[399,212],[293,208],[238,251]])
      path('#393c45',[[311,343],[408,328],[403,246],[321,229],[286,278]])
      band(153,303,black,252)
      band(147,13,grey,258)
      band(128,5,silver,259)
      band(114,12,red,260)
      band(50,12,'#42454e',261)
      // Stretch zones and reinforced knees, then boot buckles.
      path('#20232a',[[125,70],[181,56],[224,-105],[210,-326],[169,-380],[143,-312]])
      path(grey,[[174,55],[181,-44],[170,-250],[156,-308]],5)
      for(let j=0;j<6;j++)band(-307-j*13,6,'#17191f',68,143)
      path('#181a21',[[87,-389],[161,-375],[251,-399],[236,-560],[116,-574],[67,-518]])
      path('#484c53',[[141,-406],[190,-395],[246,-424],[231,-501],[175,-529],[133,-504]])
      path('#262933',[[163,-415],[243,-423],[227,-488],[193,-512],[158,-485]])
      band(-581,401,'#181b21',0,300)
      band(-584,18,grey,83,147)
      band(-610,7,red,92,139)
      for(const y of [-665,-723,-777]){
        band(y,19,'#393c44',114,155)
        band(y,12,'#727477',184,46)
      }
      band(-925,50,'#0f1014',0,290)
      c.restore()
    }
    function badge(y:number,size:number){
      c.save();c.translate(0,-y);c.transform(1,0,-.18,1,0,0)
      c.font='900 '+size+'px Arial';c.fillStyle='#eeeee9'
      c.fillText('MG',-size*1.39,0)
      c.fillStyle='#ff4026';c.fillText('67',size*.18,0);c.restore()
    }
    badge(472,73);badge(763,33)
  })
  pattern.flipY=false
  return pattern
}

export function ridingGear(material:T.MeshStandardMaterial){
  const pattern=tailoring()
  material.userData.pattern=pattern
  material.onBeforeCompile=shader=>{
    shader.uniforms.tailoring={value:pattern}
    shader.vertexShader='varying vec3 rest;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      rest=position;
    `)
    shader.fragmentShader='varying vec3 rest; uniform sampler2D tailoring;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 cloth=texture2D(tailoring,vec2(.5+rest.x,.5-rest.y*.5)).rgb;
        float lum=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        float crown=smoothstep(.639,.675,rest.y);
        float glass=crown*smoothstep(.742,.755,rest.y)*(1.-smoothstep(.835,.85,rest.y))
          *(1.-smoothstep(-.046,-.032,rest.z));
        if(rest.z<-.06&&abs(rest.x)<.16&&rest.y>.43&&rest.y<.56){
          cloth=mix(vec3(.03),vec3(.11),1.-smoothstep(.002,.006,abs(rest.x)));
        }
        diffuseColor.rgb=mix(cloth*(.61+lum*.95),vec3(.014,.026,.046),glass);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(clamp(.26+.52*roughnessFactor,.41,.83),.278,crown);
        roughnessFactor=mix(roughnessFactor,.105,glass);
      `).replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor=mix(.055,.34,crown)+glass*.47;
      `)
  }
}
