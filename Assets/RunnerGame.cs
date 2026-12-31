using System;
using UnityEngine;
using MetroDash;
#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem;
#endif

// Scene controller for Arham's MetroDash. The existing scene now carries this component.
public sealed class RunnerGame : MonoBehaviour, IPlatform
{
    [Tooltip("Optional. Use an HTTPS server on devices. Blank keeps this build offline.")]
    public string backendUrl = "";
    const string SaveKey = "MetroDash.Profile.v1";
    const string Prefix = "MetroDash.v2.";
    MetroWorld world;
    MetroMenu menu;
    MetroSound sound;
    MetroBackend backend;
    readonly RunGame game = new RunGame();
    bool swipeTracking, swipeTouch;
    Vector2 swipeStart;
    int lastQuality = -1;
    [Serializable] public sealed class Profile
    {
        public int wallet, best, totalCoins, runs, owned = 1, selected, claimed;
        public bool sound = true, highQuality = true, touchButtons = true;
    }

    void Migrate()
    {
        if (PlayerPrefs.HasKey(Prefix+"wallet") || !PlayerPrefs.HasKey(SaveKey)) return;
        Profile profile;
        try { profile = JsonUtility.FromJson<Profile>(PlayerPrefs.GetString(SaveKey,"")); }
        catch (Exception) { return; }
        if (profile == null) return;
        Save("wallet",Mathf.Max(0,profile.wallet) + 500);
        Save("farthest",Mathf.Max(0,profile.best));
        Save("best",Mathf.Max(0,profile.best));
        Save("totalCoins",Mathf.Max(0,profile.totalCoins));
        Save("runs",Mathf.Max(0,profile.runs));
        Save("skins",profile.owned|1);
        int selected = Mathf.Clamp(profile.selected,0,3);
        Save("outfit",(profile.owned & (1 << selected)) == 0 ? 0 : selected);
        Save("claimed",profile.claimed);
        Save("muted",profile.sound ? 0 : 1);
        Save("quality",profile.highQuality ? 1 : 0);
        Save("buttons",profile.touchButtons ? 1 : 0);
        PlayerPrefs.Save();
    }
    void Awake()
    {
        foreach (GameObject root in gameObject.scene.GetRootGameObjects())
            if (root != gameObject && (root.name=="Main Camera" || root.name=="Directional Light" || root.name=="Global Volume"))
                root.SetActive(false);
        Migrate();
        world=gameObject.AddComponent<MetroWorld>();
        world.Initialize();
        sound=gameObject.AddComponent<MetroSound>();
        sound.Initialize();
        backend=gameObject.AddComponent<MetroBackend>();
        backend.Initialize(backendUrl);
        game.Init(this, UnityEngine.Random.Range(1,65535));
        menu=gameObject.AddComponent<MetroMenu>();
        menu.Initialize(game);
    }
    public int Read(string key,int fallback) => PlayerPrefs.GetInt(Prefix+key,fallback);
    public void Save(string key,int value) => PlayerPrefs.SetInt(Prefix+key,value);
    public void Audio(string cue) => sound.Play(cue);
    public void Submit(int metres,int coins,int level) => backend.Submit(metres,coins,level);
    public void Refresh() => backend.Refresh();
    public int Rank(int index) => backend.Rank(index);
    public void Camera(double x,double y,double z,double yaw,double pitch,double fov)
    {
        world.Begin(new Vector3((float)x,(float)y,(float)z),Quaternion.Euler((float)pitch,(float)yaw,0),(float)fov,game.quality>=2);
    }
    public void Model(string id,double x,double y,double z,double pitch,double yaw,double roll,double sx,double sy,double sz)
    {
        world.Place(id,new Vector3((float)x,(float)y,(float)z),Quaternion.Euler((float)pitch,(float)yaw,(float)roll),
            new Vector3((float)sx,(float)sy,(float)sz));
    }
    public void Image(string id,double x,double y,double w,double h,double opacity)
    {
        menu.Draw(id,new Rect((float)x,(float)y,(float)w,(float)h),(float)opacity);
    }
    void Update()
    {
        int before = game.mode;
        menu.Layout();
        HandleKeys();
        ReadSwipe();
        game.Tick(Time.unscaledDeltaTime);
        if(before!=game.mode) { PlayerPrefs.Save(); swipeTracking=false; }
        if(lastQuality!=game.quality)
        {
            lastQuality=game.quality;
            QualitySettings.vSyncCount=0;
            Application.targetFrameRate=game.quality>=1 ? 60 : 30;
        }
        game.Scene((double)Screen.width/Math.Max(1,Screen.height));
        world.End();
    }
    void HandleKeys()
    {
        bool left=false,right=false,jump=false,duck=false,pause=false,enter=false;
#if ENABLE_INPUT_SYSTEM
        Keyboard k = Keyboard.current;
        if (k != null)
        {
            left=k.aKey.wasPressedThisFrame||k.leftArrowKey.wasPressedThisFrame;
            right=k.dKey.wasPressedThisFrame||k.rightArrowKey.wasPressedThisFrame;
            jump=k.wKey.wasPressedThisFrame||k.upArrowKey.wasPressedThisFrame||k.spaceKey.wasPressedThisFrame;
            duck=k.sKey.wasPressedThisFrame||k.downArrowKey.wasPressedThisFrame;
            pause=k.escapeKey.wasPressedThisFrame||k.pKey.wasPressedThisFrame;
            enter=k.enterKey.wasPressedThisFrame||k.rKey.wasPressedThisFrame;
        }
#elif ENABLE_LEGACY_INPUT_MANAGER
        left=Input.GetKeyDown(KeyCode.A)||Input.GetKeyDown(KeyCode.LeftArrow);
        right=Input.GetKeyDown(KeyCode.D)||Input.GetKeyDown(KeyCode.RightArrow);
        jump=Input.GetKeyDown(KeyCode.W)||Input.GetKeyDown(KeyCode.UpArrow)||Input.GetKeyDown(KeyCode.Space);
        duck=Input.GetKeyDown(KeyCode.S)||Input.GetKeyDown(KeyCode.DownArrow);
        pause=Input.GetKeyDown(KeyCode.Escape)||Input.GetKeyDown(KeyCode.P);
        enter=Input.GetKeyDown(KeyCode.Return)||Input.GetKeyDown(KeyCode.R);
#endif
        if(pause) { game.Command("back"); return; }
        if(enter) { game.Command("play"); return; }
        if(left) game.Command("left");
        if(right) game.Command("right");
        if(jump) game.Command(game.mode==1 ? "up" : "play");
        if(duck) game.Command("down");
    }
    void ReadSwipe()
    {
        bool down=false,up=false,cancel=false,isTouch=false; Vector2 point=Vector2.zero;
#if ENABLE_INPUT_SYSTEM
        Touchscreen t = Touchscreen.current; Mouse m = Mouse.current;
        if (t != null && (swipeTracking && swipeTouch || t.primaryTouch.press.wasPressedThisFrame || t.primaryTouch.press.isPressed || t.primaryTouch.press.wasReleasedThisFrame))
        {
            isTouch=true; down=t.primaryTouch.press.wasPressedThisFrame; up=t.primaryTouch.press.wasReleasedThisFrame;
            point=t.primaryTouch.position.ReadValue();
            cancel=t.primaryTouch.phase.ReadValue()==UnityEngine.InputSystem.TouchPhase.Canceled;
        }
        else if(m!=null) { down=m.leftButton.wasPressedThisFrame; up=m.leftButton.wasReleasedThisFrame; point=m.position.ReadValue(); }
#elif ENABLE_LEGACY_INPUT_MANAGER
        if(Input.touchCount>0)
        {
            Touch t=Input.GetTouch(0); isTouch=true; point=t.position;
            down=t.phase==TouchPhase.Began; up=t.phase==TouchPhase.Ended; cancel=t.phase==TouchPhase.Canceled;
        }
        else if(!swipeTracking||!swipeTouch)
        { down=Input.GetMouseButtonDown(0); up=Input.GetMouseButtonUp(0); point=Input.mousePosition; }
#endif
        if(cancel) { swipeTracking=false; return; }
        if(down)
        {
            swipeTracking=true;
            swipeTouch=isTouch; swipeStart=point;
        }
        if(up&&swipeTracking&&swipeTouch==isTouch)
        {
            swipeTracking=false;
            Vector2 d=point-swipeStart;
            if(d.magnitude < Mathf.Max(18f,Mathf.Min(Screen.width,Screen.height)*.038f) || game.mode!=1)
            {
                menu.Tap(point);
                return;
            }
            if(Mathf.Abs(d.x)>Mathf.Abs(d.y)) { game.Command(d.x>0 ? "right" : "left"); }
            else { game.Command(d.y>0 ? "up" : "down"); }
        }
    }
    void OnApplicationPause(bool paused) { if(paused) { game.Pause(); PlayerPrefs.Save(); } }
    void OnApplicationFocus(bool focused) { if(!focused) { game.Pause(); swipeTracking=false; } }
    void OnApplicationQuit() { game.FinishRun(); PlayerPrefs.Save(); }
}
