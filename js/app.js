(()=>{var b=(()=>{let o=0,r=t=>document.getElementById(t),e=t=>{r("lb-img").src="",o=t,r("lb-img").src=images[o].dataset.full||images[o].src},v=t=>{let d=t.closest(".gallery")||t.closest("figure");images=d?[...d.querySelectorAll("img")]:[t];let s=images.indexOf(t);e(s>=0?s:0),r("lightbox").classList.add("active"),document.body.style.overflow="hidden",document.addEventListener("keydown",l)},n=()=>{r("lightbox").classList.remove("active"),document.body.style.overflow="",document.removeEventListener("keydown",l)},a=()=>{o>0&&e(o-1)},c=()=>{o<images.length-1&&e(o+1)},l=t=>{t.key==="Escape"&&n(),t.key==="ArrowLeft"&&a(),t.key==="ArrowRight"&&c()};return r("lb-close")?.addEventListener("click",n),r("lb-prev")?.addEventListener("click",a),r("lb-next")?.addEventListener("click",c),{open:v}})();window.toggleFrame=o=>b.open(o);var k=()=>{let o=document.getElementById("hero-canvas");if(!o)return;let r=()=>{let i=document.getElementById("hero-text");i&&(i.style.display="block")},e=o.getContext("webgl");if(!e)return r();let v=`
    precision mediump float;

    attribute vec2 position;

    void main() { gl_Position = vec4(position, 0.0, 1.0); }
  `,n=`
    precision mediump float;

    uniform vec2 resolution;
    uniform float angle, ditherMix;

    const float tilt = 0.17;
    const float radius = 5.0 / 7.0;
    const vec2 shadowTip = vec2(1.47, -0.33);
    const float pixelsPerUnit = 60.0;
    const float minPixelsPerUnit = 20.0;

    float pixel;
    mat2 rotation;

    float bayer(vec2 cell) {
        vec2 bit = mod(cell, 2.0);
        return 2.0 * abs(bit.x - bit.y) + bit.y;
    }

    vec2 renderPyramid(vec2 p) {
        vec3 ray = vec3(0.0, -tilt, -1.0);
        vec3 pos = vec3(p.x, p.y + 1.02 * tilt, 1.02);
        ray.xz = ray.xz * rotation;
        pos.xz = pos.xz * rotation;

        for (int i = 0; i < 5; ++i) {
            if (pos.y < 0.0) break;
            vec2 face = abs(pos.x) > abs(pos.z) ? vec2(sign(pos.x), 0.0) : vec2(0.0, sign(pos.z));
            float side = max(abs(pos.x), abs(pos.z));
            float d = (side + radius * (pos.y - 1.0)) / sqrt(1.0 + radius * radius);
            if (d <= max(0.0008, pixel * 0.02)) {
                float light = 0.47 - 0.6 * dot(face, normalize(shadowTip));
                return vec2(0.84 + 0.77 * light + 0.24 * (pos.y - 0.5), 1.0);
            }
            vec3 normal = normalize(vec3(face.x, radius, face.y));
            float slope = -dot(ray, normal);
            if (slope <= 0.0) break;
            pos += ray * (d / slope);
        }
        return vec2(0.0);
    }

    float dune(vec2 p, float scale) {
        vec2 extent = vec2(1.59, 0.49 * resolution.y / scale - 0.30);
        float fade = 1.0 - smoothstep(0.65, 1.0, length(p / extent));
        if (fade == 0.0) return 0.0;

        vec2 local = vec2(p.x, -p.y / tilt) * rotation;
        float x = local.x;
        float z = local.y;

        float foot = length(max(abs(local) - radius, 0.0));
        float ridge = length(local) - 1.90 + 0.255 * sin(2.65 * x + 1.25 * z - 1.3)
                                           - 0.16 * cos(2.6 * z - 1.25 * x);

        float shade = smoothstep(-0.17, 0.17, sin(x * 2.45 - z * 1.3 - 0.6));
        float slope = exp(-2.2 * abs(ridge)) * (1.0 - smoothstep(-0.03, 0.03, ridge));
        float sand = 0.145 + (0.075 + 0.29 * shade) * slope;
        sand += 0.13 * (1.0 - smoothstep(0.0, 0.12, abs(ridge - 0.30)));
        sand += 0.07 * (1.0 - smoothstep(0.0, 0.15, abs(ridge - 0.58)));
        sand += 0.30 * exp(-7.0 * foot);

        float u = (x - radius) / (shadowTip.x - radius);
        float edge = radius * (1.0 - u) - abs(z - u * shadowTip.y);
        float shadow = smoothstep(-1.5 * pixel, 1.5 * pixel, min(edge, x - radius));

        fade *= 1.0 - smoothstep(-0.09, 0.1, p.y) * smoothstep(-0.05, 0.025, ridge);

        return mix(sand, 0.69, shadow) * fade;
    }

    vec4 dither(vec2 scene, vec2 cell) {
        float grain = (4.0 * bayer(cell) + bayer(floor(cell * 0.5)) - 7.5) / 16.0;
        float alpha = floor(6.0 * scene.y + 0.5 - grain) / 6.0;
        if (alpha == 0.0) return vec4(0.0);

        float tone = scene.x / scene.y;
        float value = floor(7.0 * tone + 0.5 + 1.2 * grain) / 7.0;
        const vec3 teal = vec3(0.0, 0.463, 0.58);
        vec3 color = mix(teal * min(value, 1.0), vec3(1.0), max(value - 1.0, 0.0));
        return vec4(color * alpha, alpha);
    }

    vec4 renderGrid(float scale, float block) {
        vec2 origin = floor(0.5 * (resolution - block));
        vec2 cell = floor((gl_FragCoord.xy - origin) / block);
        pixel = block / scale;
        vec2 p = cell * pixel + vec2(0.0, 0.30);
        vec2 scene = vec2(dune(p, scale));

        if (abs(p.x) < 1.03 && p.y > -0.19 && p.y < 1.02) {
            vec2 a = pixel * vec2(3.0, 1.0) / 12.0;
            vec2 b = vec2(-a.y, a.x);
            vec2 body = 0.25 * (renderPyramid(p + a) + renderPyramid(p - a)
                              + renderPyramid(p + b) + renderPyramid(p - b));
            scene = body + (1.0 - body.y) * scene;
        }

        return dither(scene, cell);
    }

    void main() {
        float c = cos(angle), s = sin(angle);
        rotation = mat2(c, s, -s, c);
        float scale = resolution.y / 1.58;
        float fine = max(1.0, floor(scale / pixelsPerUnit + 0.5));
        float coarse = floor(scale / minPixelsPerUnit);
        float block = mix(fine, coarse, ditherMix);
        float size = floor(block);
        vec4 color = renderGrid(scale, size);

        if (block > size) {
            color = mix(color, renderGrid(scale, size + 1.0), fract(block));
        }

        gl_FragColor = color;
    }
  `,a=e.createProgram();for(let[i,p]of[[e.VERTEX_SHADER,v],[e.FRAGMENT_SHADER,n]]){let m=e.createShader(i);e.shaderSource(m,p),e.compileShader(m),e.attachShader(a,m)}if(e.linkProgram(a),!e.getProgramParameter(a,e.LINK_STATUS))return r();e.useProgram(a),e.disable(e.DITHER);let c=new Float32Array([-1,-1,1,-1,-1,1,1,1]);e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,c,e.STATIC_DRAW);let l=e.getAttribLocation(a,"position");e.enableVertexAttribArray(l),e.vertexAttribPointer(l,2,e.FLOAT,!1,0,0);let t=e.getUniformLocation(a,"angle"),d=e.getUniformLocation(a,"ditherMix");o.style.display="block",o.width=o.clientWidth,o.height=o.clientHeight,e.viewport(0,0,o.width,o.height),e.uniform2f(e.getUniformLocation(a,"resolution"),o.width,o.height);let s=!1,f=0;o.addEventListener("click",()=>{s=!s});let g=36,x,h;function u(i){h??=i;let p=Math.min(.1,(i-(x??i))*.001);x=i,f=s?Math.min(1,f+p/1.2):Math.max(0,f-p/.9);let y=.6+(i-h)*.001%g*(2*Math.PI/g);e.uniform1f(t,y),e.uniform1f(d,f),e.drawArrays(e.TRIANGLE_STRIP,0,4),requestAnimationFrame(u)}requestAnimationFrame(u)};k();})();
