using System.Collections.Generic;
using UnityEngine;

// Original effects and a bundled instrumental loop.
public sealed class MetroSound : MonoBehaviour
{
    readonly Dictionary<string,AudioClip> clips=new Dictionary<string,AudioClip>();
    AudioSource speaker, music;
    public bool Enabled { get; set; } = true;
    public void Initialize()
    {
        speaker=gameObject.AddComponent<AudioSource>(); speaker.playOnAwake=false; speaker.spatialBlend=0; speaker.volume=.55f;
        music=gameObject.AddComponent<AudioSource>();
        music.playOnAwake=false; music.loop=true; music.volume=.38f; music.spatialBlend=0;
        music.clip=Resources.Load<AudioClip>("MetroDash/coast");
        Add("coin",.135f,1200,2080,0);
        Add("jump",.14f,240,570,.10f);
        Add("slide",.16f,380,100,.67f);
        Add("reward",.32f,430,1120,.05f);
        Add("start",.24f,170,430,.08f);
        Add("crash",.37f,105,42,.65f);
    }
    void Add(string name,float duration,float begin,float end,float noise)
    {
        const int sr=22050; int count=Mathf.CeilToInt(sr*duration);
        float[] data=new float[count]; float phase=0;
        System.Random rng=new System.Random(837+name.Length);
        for(int i=0;i<count;i++)
        {
            float t=(float)i/count; phase+=Mathf.Lerp(begin,end,t)*Mathf.PI*2/sr;
            float envelope=Mathf.Min(1,t*24)*Mathf.Pow(1-t,2);
            data[i]=envelope*.48f*((Mathf.Sin(phase)+.18f*Mathf.Sin(phase*2.06f))*(1-noise)+((float)rng.NextDouble()*2-1)*noise);
        }
        AudioClip clip=AudioClip.Create("Metro "+name,count,1,sr,false); clip.SetData(data,0); clips.Add(name,clip);
    }
    public void Play(string name)
    {
        if(name=="stop") { music.Pause(); return; }
        if(!Enabled) return;
        if(name=="music")
        {
            if(music.clip!=null) { if(music.timeSamples>0) music.UnPause(); else music.Play(); }
            return;
        }
        if(name=="power") name="reward";
        if(name=="swipe") name="slide";
        if(speaker!=null&&clips.TryGetValue(name,out AudioClip clip)) speaker.PlayOneShot(clip);
    }
    void OnDestroy() { foreach(AudioClip clip in clips.Values) if(clip!=null) Destroy(clip); }
}
