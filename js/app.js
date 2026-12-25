(()=>{var x=(()=>{let t=0,i=o=>document.getElementById(o),e=o=>{i("lb-img").src="",t=o,i("lb-img").src=images[t].dataset.full||images[t].src},p=o=>{let f=o.closest(".gallery")||o.closest("figure");images=f?[...f.querySelectorAll("img")]:[o];let n=images.indexOf(o);e(n>=0?n:0),i("lightbox").classList.add("active"),document.body.style.overflow="hidden",document.addEventListener("keydown",s)},l=()=>{i("lightbox").classList.remove("active"),document.body.style.overflow="",document.removeEventListener("keydown",s)},a=()=>{t>0&&e(t-1)},d=()=>{t<images.length-1&&e(t+1)},s=o=>{o.key==="Escape"&&l(),o.key==="ArrowLeft"&&a(),o.key==="ArrowRight"&&d()};return i("lb-close")?.addEventListener("click",l),i("lb-prev")?.addEventListener("click",a),i("lb-next")?.addEventListener("click",d),{open:p}})();window.toggleFrame=t=>x.open(t);var b=()=>{let t=document.getElementById("hero-canvas");if(!t)return;let i=()=>document.getElementById("hero-text")?.style.setProperty("display","block"),e=t.getContext("webgl");if(!e)return i();let p=`
    attribute vec2 position;

    void main() { gl_Position = vec4(position, 0.0, 1.0); }
  `,l=`
    precision mediump float;

    uniform vec2 resolution;
    uniform float angle, ditherMix;

    const float orbitRadius = 6.0;
    const float focalLength = 6.0;
    const float cameraHeight = 1.35;
    const vec3 target = vec3(0.0, 0.30, 0.0);
    const vec3 sun = normalize(vec3(-1.47, 1.0, 0.33));
    const float radius = 5.0 / 7.0;
    const float duneHeight = 0.18;
    const float ditheringPixelsPerUnit = 20.0;

    vec3 eye;
    vec2 baseCenter;
    mat3 view;

    float bayer(vec2 cell) {
        vec2 bit = mod(cell, 2.0);
        return 2.0 * abs(bit.x - bit.y) + bit.y;
    }

    float intersectPyramid(vec3 origin, vec3 ray, out vec3 normal) {
        vec2 face = vec2(1.0, 0.0);
        for (int i = 0; i < 4; ++i) {
            normal = vec3(face.x, radius, face.y);
            float distanceToFace = dot(normal, origin) - radius;
            float approach = -dot(normal, ray);
            if (distanceToFace > 0.0 && approach > 0.0001) {
                vec3 hit = origin + ray * (distanceToFace / approach);
                float width = radius * (1.0 - hit.y);
                if (hit.y >= 0.0 && abs(dot(hit.xz, face.yx)) <= width) return hit.y;
            }

            face = vec2(-face.y, face.x);
        }

        return -1.0;
    }

    float distanceToBase(vec2 p) {
        return length(max(abs(p) - radius, 0.0));
    }

    float sandHeight(vec2 p) {
        float bend = 0.24 * sin(2.6 * p.y + p.x) + 0.10 * sin(4.3 * p.y - 1.7 * p.x);
        float wave = fract(0.80 * (p.x + bend) + 0.19 * p.y);
        float ridge = min(wave / 0.67, (1.0 - wave) / 0.33);
        float drift = 0.77 + 0.23 * sin(3.4 * p.x + 2.8 * p.y);
        float profile = ridge * ridge * (1.65 - 0.65 * ridge);
        return duneHeight * drift * profile * smoothstep(0.0, 0.54, distanceToBase(p));
    }

    vec3 traceSand(vec3 ray) {
        const int steps = 12;
        vec3 delta = ray * (-duneHeight / (float(steps) * ray.y));
        vec3 pos = eye + ray * ((duneHeight - eye.y) / ray.y);
        float gap = pos.y - sandHeight(pos.xz);
        for (int i = 0; i < steps; ++i) {
            pos += delta;
            float nextGap = pos.y - sandHeight(pos.xz);
            if (nextGap <= 0.0) {
                float fraction = -nextGap / max(gap - nextGap, 0.00001);
                return pos - delta * fraction;
            }

            gap = nextGap;
        }

        return pos;
    }

    float illumination(vec3 normal, float skyExposure, float sunVisibility) {
        float ambient = 0.79 + 0.24 * (skyExposure - 0.5);
        float direct = max(dot(normal, sun), 0.0);
        return ambient + 0.88 * direct * sunVisibility;
    }

    float visibleSun(vec3 hit) {
        vec3 face;
        if (intersectPyramid(hit, sun, face) >= 0.0) return 0.0;

        vec3 probe = hit + 0.13 * sun;
        return 1.0 - smoothstep(-0.02, 0.025, sandHeight(probe.xz) - probe.y);
    }

    float shadeSand(vec3 hit) {
        vec2 p = hit.xz;
        vec2 d = vec2(0.018, 0.0);
        float dx = sandHeight(p + d.xy) - sandHeight(p - d.xy);
        float dz = sandHeight(p + d.yx) - sandHeight(p - d.yx);
        vec3 normal = normalize(vec3(-dx, 2.0 * d.x, -dz));
        float skyExposure = 0.5 * (normal.y + hit.y / duneHeight);
        float light = illumination(normal, skyExposure, visibleSun(hit));
        float ripples = sin(30.0 * (p.x + 0.18 * sin(2.6 * p.y + p.x)) + 6.0 * p.y);
        float sand = 1.19 - 0.69 * light + 0.20 * exp(-9.0 * distanceToBase(p));
        sand += 0.026 * ripples * smoothstep(0.0, 0.05, hit.y);
        return clamp(sand, 0.0, 1.0);
    }

    vec2 renderScene(vec2 p) {
        vec3 ray = view * vec3(p, focalLength);
        vec3 normal;
        float height = intersectPyramid(eye, ray, normal);
        float edge = length((p - baseCenter) / vec2(1.59, 0.47));

        if (height < duneHeight && edge < 1.0) {
            vec3 sand = traceSand(ray);
            if (sand.y > height) {
                float fade = 1.0 - smoothstep(0.71, 1.0, edge);
                fade *= 1.0 - smoothstep(1.63, 2.36, length(sand.xz));
                return vec2(shadeSand(sand) * fade);
            }
        }

        if (height < 0.0) return vec2(0.0);

        return vec2(illumination(normalize(normal), height, 1.0), 1.0);
    }

    vec4 renderGrid(bool dithered) {
        float scale = resolution.y / 1.58;
        float block = dithered ? max(1.0, floor(scale / ditheringPixelsPerUnit)) : 1.0;
        vec2 origin = floor(0.5 * (resolution - block));
        vec2 cell = floor((gl_FragCoord.xy - origin) / block);
        float pixel = block / scale;
        vec2 p = cell * pixel;
        vec2 offset = pixel * vec2(3.0, 1.0) / 12.0;
        vec2 scene = vec2(0.0);
        for (int i = 0; i < 4; ++i) {
            scene += renderScene(p + offset);
            offset = vec2(-offset.y, offset.x);
        }
        scene *= 0.25;

        float alpha = scene.y;
        if (alpha == 0.0) return vec4(0.0);

        float tone = scene.x / alpha;
        if (dithered) {
            float grain = (4.0 * bayer(cell) + bayer(floor(cell * 0.5)) - 7.5) / 16.0;
            alpha = floor(6.0 * alpha + 0.5 - grain) / 6.0;
            tone = floor(7.0 * tone + 0.5 + 1.2 * grain) / 7.0;
        }

        const vec3 teal = vec3(0.0, 0.463, 0.58);
        vec3 color = mix(teal * min(tone, 1.0), vec3(1.0), max(tone - 1.0, 0.0));
        return vec4(color * alpha, alpha);
    }

    void main() {
        eye = vec3(orbitRadius * sin(angle), cameraHeight, orbitRadius * cos(angle));
        vec3 forward = normalize(target - eye);
        vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
        view = mat3(right, cross(right, forward), forward);
        vec3 base = -eye * view;
        baseCenter = focalLength * base.xy / base.z;
        vec4 color = renderGrid(ditherMix == 1.0);
        gl_FragColor = ditherMix > 0.0 && ditherMix < 1.0
            ? mix(color, renderGrid(true), ditherMix)
            : color;
    }
  `,a=e.createProgram();for(let[g,r]of[[e.VERTEX_SHADER,p],[e.FRAGMENT_SHADER,l]]){let c=e.createShader(g);e.shaderSource(c,r),e.compileShader(c),e.attachShader(a,c)}if(e.linkProgram(a),!e.getProgramParameter(a,e.LINK_STATUS))return i();e.useProgram(a),e.disable(e.DITHER);let d=new Float32Array([-1,-1,1,-1,-1,1,1,1]);e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,d,e.STATIC_DRAW);let s=e.getAttribLocation(a,"position");e.enableVertexAttribArray(s),e.vertexAttribPointer(s,2,e.FLOAT,!1,0,0);let o=e.getUniformLocation(a,"angle"),f=e.getUniformLocation(a,"ditherMix");t.style.display="block",t.width=t.clientWidth,t.height=t.clientHeight,e.viewport(0,0,t.width,t.height),e.uniform2f(e.getUniformLocation(a,"resolution"),t.width,t.height);let n=!1,h=0;t.addEventListener("click",()=>{n=!n});let v=24e3,y,m;requestAnimationFrame(function g(r){m??=r;let c=Math.min(100,r-(y??r))/500;y=r,h=n?Math.min(1,h+c):Math.max(0,h-c);let u=.6+(r-m)%v*(2*Math.PI/v);e.uniform1f(o,u),e.uniform1f(f,h),e.drawArrays(e.TRIANGLE_STRIP,0,4),requestAnimationFrame(g)})};b();})();
