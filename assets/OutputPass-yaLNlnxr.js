import{Z as o,ah as n,ai as r,aj as s,ak as l,al as p,am as g,a5 as f,an as _,aa as u,ao as h}from"./three-CWALgSJD.js";import{P as M,F as m}from"./Pass-BW-vm3ik.js";const i={name:"OutputShader",uniforms:{tDiffuse:{value:null},px:{value:[0,0]},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		precision highp float;

		uniform sampler2D tDiffuse; uniform vec2 px;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		vec3 skG(vec3 c){ c=clamp(c,0.,1.); float l=dot(c,vec3(.2126,.7152,.0722)),x=max(c.r,max(c.g,c.b)),s=(x-min(c.r,min(c.g,c.b)))/(x+.0001); c=mix(vec3(l),c,.97-.34*smoothstep(.4,.95,s)); c*=mix(vec3(.92,.985,1.07),vec3(1.045,1.,.94),smoothstep(.01,.45,l)); return mix(c,c*c*(3.-2.*c),.12); }
		void main() {

			vec4 c0 = texture2D( tDiffuse, vUv ); vec3 a1 = texture2D( tDiffuse, vUv + vec2( px.x, 0. ) ).rgb, a2 = texture2D( tDiffuse, vUv - vec2( px.x, 0. ) ).rgb, a3 = texture2D( tDiffuse, vUv + vec2( 0., px.y ) ).rgb, a4 = texture2D( tDiffuse, vUv - vec2( 0., px.y ) ).rgb;
			vec3 mn = min( c0.rgb, min( min( a1, a2 ), min( a3, a4 ) ) ), mx = max( c0.rgb, max( max( a1, a2 ), max( a3, a4 ) ) );
			gl_FragColor = vec4( clamp( c0.rgb + ( c0.rgb - ( a1 + a2 + a3 + a4 ) * .25 ) * .6, mn * .88, mx * 1.12 ), c0.a );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb ); gl_FragColor.rgb = skG( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb ); gl_FragColor.rgb = skG( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#elif defined( CUSTOM_TONE_MAPPING )

				gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`};class T extends M{constructor(){super(),this.uniforms=o.clone(i.uniforms),this.material=new n({name:i.name,uniforms:this.uniforms,vertexShader:i.vertexShader,fragmentShader:i.fragmentShader}),this._fsQuad=new m(this.material),this._outputColorSpace=null,this._toneMapping=null}render(e,a,t){this.uniforms.tDiffuse.value=t.texture,this.uniforms.px.value=[1/t.width,1/t.height],this.uniforms.toneMappingExposure.value=e.toneMappingExposure,(this._outputColorSpace!==e.outputColorSpace||this._toneMapping!==e.toneMapping)&&(this._outputColorSpace=e.outputColorSpace,this._toneMapping=e.toneMapping,this.material.defines={},r.getTransfer(this._outputColorSpace)===s&&(this.material.defines.SRGB_TRANSFER=""),this._toneMapping===l?this.material.defines.LINEAR_TONE_MAPPING="":this._toneMapping===p?this.material.defines.REINHARD_TONE_MAPPING="":this._toneMapping===g?this.material.defines.CINEON_TONE_MAPPING="":this._toneMapping===f?this.material.defines.ACES_FILMIC_TONE_MAPPING="":this._toneMapping===_?this.material.defines.AGX_TONE_MAPPING="":this._toneMapping===u?this.material.defines.NEUTRAL_TONE_MAPPING="":this._toneMapping===h&&(this.material.defines.CUSTOM_TONE_MAPPING=""),this.material.needsUpdate=!0),this.renderToScreen===!0?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(a),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}}export{T as OutputPass};
