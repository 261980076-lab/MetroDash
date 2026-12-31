// Built-in pipeline version. Uses baked vertex lighting and a sky gradient.
// No depth prepass, compute shaders, shadow maps or image effects.
Shader "MetroDash/Coastal"
{
    Properties { _Sky ("Sky", Float) = 0 }
    SubShader
    {
        Tags { "RenderType"="Opaque" "Queue"="Geometry" }
        Pass
        {
            Cull Off
            ZWrite On
            CGPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #include "UnityCG.cginc"
            float _Sky;
            struct Attributes
            {
                float4 vertex : POSITION;
                float4 color : COLOR;
            };
            struct Varyings
            {
                float4 pos : SV_POSITION;
                float3 tint : TEXCOORD0;
                float3 ray : TEXCOORD1;
                float depth : TEXCOORD2;
            };
            Varyings Vert(Attributes v)
            {
                Varyings o;
                o.pos = UnityObjectToClipPos(v.vertex);
                o.ray = mul(unity_ObjectToWorld, v.vertex).xyz - _WorldSpaceCameraPos;
                o.depth = o.pos.w;
                o.tint = v.color.rgb;
                return o;
            }
            half4 Frag(Varyings i) : SV_Target
            {
                float3 rgb = lerp(i.tint,float3(.72,.80,.84),.76*smoothstep(12,123,i.depth));
                if (_Sky > .5)
                {
                    float3 direction = normalize(i.ray);
                    rgb = lerp(float3(.997,.861,.705),float3(.35,.68,.83),smoothstep(-.065,.205,direction.y));
                    rgb = lerp(rgb,float3(.08,.32,.54),smoothstep(.12,.68,direction.y));
                    float glow = saturate(dot(direction,normalize(float3(-.44,.35,1))));
                    rgb += float3(.32,.19,.065)*pow(glow,18.0);
                }
                #ifndef UNITY_COLORSPACE_GAMMA
                    rgb = GammaToLinearSpace(saturate(rgb));
                #endif
                return half4(rgb,1);
            }
            ENDCG
        }
    }
    Fallback Off
}
