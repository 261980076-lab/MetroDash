using System;
using System.Collections.Generic;
using MetroDash;

class GameTests : IPlatform
{
    Dictionary<string,int> saved = new Dictionary<string,int>();
    public int posted;
    public int Read(string key,int fallback) => saved.ContainsKey(key) ? saved[key] : fallback;
    public void Save(string key,int value) { saved[key]=value; }
    public void Audio(string cue) {}
    public void Camera(double x,double y,double z,double yaw,double pitch,double fov) {}
    public void Model(string id,double x,double y,double z,double a,double b,double c,double sx,double sy,double sz) {}
    public void Image(string id,double x,double y,double w,double h,double opacity) {}
    public int Rank(int n) => -1;
    public void Refresh() {}
    public void Submit(int metres,int coins,int level) { posted++; }
    static void Check(bool passed,string label)
    {
        if (!passed) throw new Exception(label);
    }

    // Follow the lane marked by the next line of coins using legal inputs only.
    static void Course(int level,int seed,int frames)
    {
        var mock = new GameTests();
        var g = new RunGame();
        g.Init(mock,seed);
        g.difficulty=level;
        g.StartRun();
        bool sawRamp=false, jumped=false, slipped=false, moving=false, power=false;
        while(g.mode==1 && g.distance<2500)
        {
            int goal=g.target;
            bool betweenTrains=false;
            double nearest=1e6;
            foreach (Item p in g.items)
            {
                if(p.kind==4) moving=true;
                if(p.kind>=3 && p.kind<=5 && p.z<=0 && p.z>=-16) betweenTrains=true;
                if(p.kind>=6 && !p.gone && p.z>0 && p.z<nearest) {nearest=p.z;goal=p.lane;}
            }
            if(!betweenTrains && g.target!=goal && nearest<=13)
                g.Command(goal<g.target ? "left" : "right");
            foreach(Item p in g.items)
            {
                if(p.lane!=goal || p.z<0 || p.z/g.speed>.36) continue;
                if(p.kind==1 && g.foot==0 && g.vertical==0) { jumped=true;g.Command("up"); }
                if(p.kind==2 && g.slide==0) { slipped=true;g.Command("down"); }
            }
            g.Tick(1.0/frames);
            if(g.foot>3.5)sawRamp=true;
            if(g.magnet>0)power=true;
            Check(g.items.Count<110,"bounded active objects");
            if(g.mode!=1)
            {
                Console.WriteLine("Lane "+g.target+" x "+g.runnerX+" y "+g.foot+" magnet "+g.magnet);
                foreach(Item p in g.items) if(p.z<31) Console.WriteLine("Kind "+p.kind+" lane "+p.lane+" z "+p.z+" y "+p.y);
            }
            if(g.mode!=1)
                throw new Exception("Route blocked at "+g.distance+" level "+level+" seed "+seed+" input "+g.reason);
        }
        Check(sawRamp&&jumped&&slipped&&moving&&power,"move coverage");
        g.Pause(); double distance=g.distance; g.Tick(.1);
        Check(g.distance==distance,"pause");
        g.Home();g.Home();
        Check(mock.posted==1&&mock.saved["runs"]==1,"one submission");
    }
    static void Main()
    {
        var port=new GameTests();
        var g=new RunGame();
        g.Init(port,6); g.Resize(16.0/9);
        Check(g.wallet==500 && g.characters==1,"welcome");
        g.Tap(496,532); g.Tap(508,333); g.Tap(361,413);
        Check(g.mode==4 && g.avatar==0 && g.wallet==500,"insufficient funds");
        int[] prices={0,1000,3000,6000,12000,30000};
        for(int i=1;i<=5;i++)
        {
            g.wallet=prices[i];g.Tap(361,413);
            Check(g.mode==0 && g.avatar==i && g.wallet==0,"buy "+i);
            g=new RunGame();g.Init(port,10);g.Resize(16.0/9);
            Check(g.wallet==0 && g.avatar==i && (g.characters & (1<<i))!=0,"reload");
            g.Tap(496,532); g.Tap(361,413); Check(g.wallet==0 && g.mode==0,"free reuse");
            g.Tap(496,532); g.Tap(508,333);
        }
        g.Home();g.StartRun();
        for(int j=0;j<42;j++)g.Tick(.1);
        Check(g.mode==3 && g.coins==60 && port.posted==1,"crash and collect");
        g.Command("play");Check(g.mode==1 && g.distance==0 && g.wallet==60,"retry");
        g.guard=18;
        for(int j=0;j<43;j++)g.Tick(.1);
        Check(g.mode==1&&g.guard==0,"shield");
        g.Home();g.StartRun();g.Pause();g.Home();g.mode=6;
        int before=g.wallet;
        g.Tap(745,275);g.Tap(745,275);
        Check(g.wallet==before+40,"claim once");
        Console.WriteLine("Economy, persistence, collision, shield, pause, retry and mission checks passed");
        for(int d=0;d<3;d++)for(int i=0;i<10;i++)
            Course(d,107*i+1,i%2==0 ? 30 : 60);
        Console.WriteLine("30 runs passed at 30/60 fps on easy, normal and hard, 75 km total");
    }
}
