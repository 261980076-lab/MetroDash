using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;

// Included to make opening the scene and local builds easy.
public sealed class MetroDashEditor : IPreprocessBuildWithReport
{
    const string ScenePath="Assets/Scenes/MetroDash.unity";
    public int callbackOrder=>-100;

    static void EnsureMaterials()
    {
        if(AssetDatabase.LoadAssetAtPath<Shader>("Assets/MetroDash/Resources/MetroDash/Coastal.shader")==null)
            throw new BuildFailedException("MetroDash shader missing. Restore the MetroDash Resources folder.");
    }
    public void OnPreprocessBuild(BuildReport report) { EnsureMaterials(); }
    [MenuItem("MetroDash/Open game scene",false,1)]
    static void OpenScene()
    {
        if(EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())
            EditorSceneManager.OpenScene(ScenePath);
    }
    [MenuItem("MetroDash/Build Android APK",false,20)]
    static void Android()
    {
        if(!BuildPipeline.IsBuildTargetSupported(BuildTargetGroup.Android,BuildTarget.Android))
        {EditorUtility.DisplayDialog("Install Android modules","In Unity Hub > Installs, add Android Build Support, SDK & NDK and OpenJDK to this Unity version.","OK");return;}
        string path=EditorUtility.SaveFilePanel("Save MetroDash APK","","MetroDash","apk");
        if(string.IsNullOrEmpty(path))return;
        EditorUserBuildSettings.buildAppBundle=false;
        Build(path,BuildTarget.Android);
    }
    [MenuItem("MetroDash/Build Windows game",false,21)]
    static void Windows()
    {
        if(!BuildPipeline.IsBuildTargetSupported(BuildTargetGroup.Standalone,BuildTarget.StandaloneWindows64))
        {EditorUtility.DisplayDialog("Install Windows build support","Use Unity Hub to install Windows build support for this editor.","OK");return;}
        string path=EditorUtility.SaveFilePanel("Save MetroDash Windows build","","MetroDash","exe");
        if(string.IsNullOrEmpty(path))return;
        Build(path,BuildTarget.StandaloneWindows64);
    }
    static void Build(string path,BuildTarget target)
    {
        EnsureMaterials();
        if(!File.Exists(ScenePath)) {Debug.LogError("MetroDash scene not found.");return;}
        var report=BuildPipeline.BuildPlayer(new BuildPlayerOptions{
            scenes=new[]{ScenePath}, locationPathName=path,target=target,options=BuildOptions.None
        });
        if(report.summary.result==BuildResult.Succeeded) Debug.Log("MetroDash build created: "+path);
        else Debug.LogError("MetroDash build did not succeed. Check Unity Console.");
    }
}
