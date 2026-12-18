import * as T from "three";

// Mipmapped window bays and surface grain. Red is diffuse reflectance,
// green is illuminated glass, blue is grain, alpha is the glazing mask.
export function citySurfaces() {
  let seed = 1189;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pixels = new Uint8Array(512 * 512 * 4);
  for (let row = 0; row < 16; row++)
    for (let col = 0; col < 16; col++) {
      const lit = random() < 0.32 ? 0.3 + random() * 0.7 : 0;
      const shade = random() * 0.25;
      const curtain = random() * 12;
      for (let y = 0; y < 32; y++)
        for (let x = 0; x < 32; x++) {
          const i = 4 * ((row * 32 + y) * 512 + col * 32 + x);
          const frame = x > 4 && x < 27 && y > 6 && y < 28;
          const glass =
            frame && x > 5 && x < 26 && x !== 17 && y > 8 && y < 27 && y !== 22;
          const albedo = glass
            ? 0.11 + shade + y * 0.004
            : frame
              ? 0.83
              : y === 6 && x > 3 && x < 28
                ? 0.34
                : y < 2
                  ? 0.54
                  : 0.88;
          pixels[i] = 255 * albedo;
          pixels[i + 1] = glass && y < 28 - curtain ? 255 * lit : 0;
          pixels[i + 2] = 255 * random();
          pixels[i + 3] = glass ? 255 : 0;
        }
    }
  const tile = new T.DataTexture(pixels, 512, 512);
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.generateMipmaps = true;
  tile.minFilter = T.LinearMipMapLinearFilter;
  tile.magFilter = T.LinearFilter;
  tile.needsUpdate = true;
  tile.anisotropy = 2;
  const night = { value: 0 },
    snow = { value: 0 };
  const walls = new T.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    side: T.DoubleSide,
  });
  const ground = new T.MeshLambertMaterial({ vertexColors: true });
  for (const mat of [walls, ground]) {
    mat.customProgramCacheKey = () =>
      mat === walls ? "atlas-windows" : "atlas-rock";
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        atlasTile: { value: tile },
        night,
        snow,
      });
      shader.vertexShader =
        "varying vec3 site;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n site=position;",
        );
      shader.fragmentShader =
        `varying vec3 site;
        uniform sampler2D atlasTile;
        uniform float night, snow;
      ` + shader.fragmentShader;
      const marker = "#include <normal_fragment_begin>";
      shader.fragmentShader = shader.fragmentShader.replace(
        marker,
        marker +
          (mat === walls
            ? `
        vec3 n = inverseTransformDirection(normal,viewMatrix);
        float roof = step(.8,abs(n.y));
        vec2 axis = vec2(n.z,-n.x);
        vec2 uv = vec2(dot(site.xz,axis),site.y) / vec2(.085,.124);
        vec4 bay = texture2D(atlasTile,uv);
        float grain = texture2D(atlasTile,site.xz*.38).b;
        vec3 stone=diffuseColor.rgb;
        vec3 glazing=mix(stone,vec3(.39,.66,.92),bay.a*.82);
        diffuseColor.rgb=mix(glazing*bay.r,mix(stone*.52,vec3(.91,.95,1.),snow)*(.79+.42*grain),roof);
        totalEmissiveRadiance+=(1.-roof)*(vec3(1.,.51,.14)*bay.g*night*1.6+vec3(.07,.13,.2)*bay.a*(1.-night));
      `
            : `
        vec2 p=site.xz;
        float large=texture2D(atlasTile,p*.017).b;
        float mid=texture2D(atlasTile,p*.092).b;
        float grain=texture2D(atlasTile,p*.44).b;
        float rock=1.-smoothstep(.013,.042,site.y+.018*(mid-.5));
        vec3 shore=mix(vec3(.12,.115,.098),vec3(.4,.36,.29),mid);
        diffuseColor.rgb=mix(diffuseColor.rgb,shore,rock*(1.-.55*snow));
        diffuseColor.rgb*=.46+.49*large+.37*mid+.22*grain;
      `),
      );
    };
  }
  return {
    ground,
    walls,
    update(season: number, time: number) {
      night.value = time === 3 ? 1 : time === 2 ? 0.18 : 0;
      snow.value = season === 3 ? 1 : 0;
    },
    dispose: () => tile.dispose(),
  };
}
