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
                float3 rgb = lerp(i.color, float3(.767,.89,1), .895 * smoothstep(4,115,i.depth));
                if (_Sky > .5)
                {
                    float3 dir = normalize(i.ray);
                    rgb = lerp(float3(.988,.934,.818),float3(.338,.85,1),smoothstep(-.054,.196,dir.y));
                    rgb = lerp(rgb,float3(.025,.551,.987),smoothstep(.127,.49,dir.y));
                    rgb += float3(.9,.68,.35)*pow(saturate(dot(dir,normalize(float3(-.44,.35,1)))),36);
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
