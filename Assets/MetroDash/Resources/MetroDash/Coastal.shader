Shader "MetroDash/Coastal"
{
    Properties { _Sky ("Sky", Float) = 0 }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" }
        Pass
        {
            Tags { "LightMode"="SRPDefaultUnlit" }
            Cull Off
            ZWrite On
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.core/ShaderLibrary/Color.hlsl"
            CBUFFER_START(UnityPerMaterial)
                float _Sky;
            CBUFFER_END
            struct Input { float4 vertex : POSITION; float4 color : COLOR; };
            struct Varyings { float4 clip : SV_POSITION; float3 color : COLOR; float3 ray : TEXCOORD0; float depth : TEXCOORD1; };
            Varyings Vert(Input i)
            {
                Varyings o;
                float3 world = TransformObjectToWorld(i.vertex.xyz);
                o.clip = TransformWorldToHClip(world);
                o.depth = o.clip.w;
                o.ray = world - GetCameraPositionWS();
                o.color = i.color.rgb;
                return o;
            }
            half4 Frag(Varyings i) : SV_Target
            {
                float3 rgb = lerp(i.color, float3(.72,.80,.84), .76 * smoothstep(12,123,i.depth));
                if (_Sky > .5)
                {
                    float3 dir = normalize(i.ray);
                    rgb = lerp(float3(.997,.861,.705),float3(.35,.68,.83),smoothstep(-.065,.205,dir.y));
                    rgb = lerp(rgb,float3(.08,.32,.54),smoothstep(.12,.68,dir.y));
                    rgb += float3(.32,.19,.065)*pow(saturate(dot(dir,normalize(float3(-.44,.35,1)))),18);
                }
                #ifndef UNITY_COLORSPACE_GAMMA
                    rgb = SRGBToLinear(saturate(rgb));
                #endif
                return half4(rgb,1);
            }
            ENDHLSL
        }
    }
}
