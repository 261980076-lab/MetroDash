"""Generate the Built-in Render Pipeline project as a separate archive."""
import json
import re
import sys
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[2]
LITE = Path(__file__).resolve().parent
NAME = "MetroDashLite"


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def package_graph():
    manifest = json.loads(read("Packages/manifest.json"))["dependencies"]
    lock = json.loads(read("Packages/packages-lock.json"))["dependencies"]
    direct = {k: v for k, v in manifest.items()
              if k == 'com.unity.inputsystem' or k.startswith('com.unity.modules.')}
    result = {}
    queue = [(d, 0) for d in direct]
    for name, depth in queue:
        if name in result:
            continue
        item = lock[name]
        assert item["source"] == "builtin", name
        result[name] = dict(item, depth=depth)
        queue.extend((d, depth+1) for d in item["dependencies"])
    assert all(result[k]['version'] == v for k, v in direct.items())
    return {f"Packages/{k}.json": json.dumps({"dependencies": value}, indent=2)+"\n"
            for k, value in [("manifest", direct), ("packages-lock", result)]}


def build(destination):
    files = package_graph()
    settings = read("ProjectSettings/ProjectSettings.asset")
    settings = re.sub(r"  templatePackageId: .*", "  templatePackageId:", settings)
    settings = re.sub(r"  templateDefaultScene: .*", "  templateDefaultScene: Assets/Scenes/MetroDash.unity", settings)
    files['ProjectSettings/ProjectSettings.asset'] = settings
    graphics = read("ProjectSettings/GraphicsSettings.asset")
    graphics = re.sub(r"  m_RenderPipelineGlobalSettingsMap:\n(?:    [^\n]+\n)+",
                      "  m_RenderPipelineGlobalSettingsMap: {}\n", graphics)
    files['ProjectSettings/GraphicsSettings.asset'] = graphics
    quality = read("ProjectSettings/QualitySettings.asset")
    quality = re.sub(r"    customRenderPipeline: .*", "    customRenderPipeline: {fileID: 0}", quality)
    quality = quality.replace("    shadows: 2", "    shadows: 0").replace("    pixelLightCount: 2", "    pixelLightCount: 0")
    quality = quality.replace("    antiAliasing: 0", "    antiAliasing: 2")
    files['ProjectSettings/QualitySettings.asset'] = quality
    # The game creates its own camera and audio listener at runtime. Remove all
    # sample camera/light and post-process objects with pipeline-specific scripts.
    scene = read("Assets/Scenes/MetroDash.unity")
    header = scene[:scene.index("--- !u!1 &330585543")]
    header = header.replace("m_EnableBakedLightmaps: 1", "m_EnableBakedLightmaps: 0")
    header = re.sub(r"  m_SkyboxMaterial: .*", "  m_SkyboxMaterial: {fileID: 0}", header)
    header = re.sub(r"  m_LightingDataAsset: .*", "  m_LightingDataAsset: {fileID: 0}", header)
    controller = scene[scene.index("--- !u!1 &551014201"):].split('  m_Roots:')[0]
    files['Assets/Scenes/MetroDash.unity'] = header + controller + '  m_Roots:\n  - {fileID: 551014202}\n'
    files['Assets/MetroDash/Resources/MetroDash/Coastal.shader'] = (LITE / 'Coastal.shader').read_text()
    # A single menu command opens the correct scene and starts the game even
    # when a first-time import leaves the editor looking at an untitled scene.
    editor = read("Assets/Editor/MetroDashEditor.cs")
    action = '''    [MenuItem("MetroDash/Play Metro Dash", false, 0)]
    static void PlayGame()
    {
        if (EditorApplication.isPlayingOrWillChangePlaymode) return;
        if (UnityEngine.SceneManagement.SceneManager.GetActiveScene().path != ScenePath)
        {
            if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
            EditorSceneManager.OpenScene(ScenePath);
        }
        EditorApplication.isPlaying = true;
    }

'''
    marker = '    [MenuItem("MetroDash/Open game scene"'
    assert marker in editor
    files['Assets/Editor/MetroDashEditor.cs'] = editor.replace(marker, action + marker)
    files['START_HERE.txt'] = '''METRO DASH LITE
Developed by Arham

ZIP ko Extract All se naye folder mein nikalein. Purani files alag rakhein.

ABHI KHELNA HAI
MetroDashLite ke andar Build folder mein MetroDash.html par double-click karein.
Game ko Chrome ya Edge mein kholein. Is tareeqe ke liye Unity ki zaroorat nahi.

UNITY HUB
1. Projects > Add > Add project from disk kholein.
2. MetroDashLite folder chunein jahan Assets, Packages aur ProjectSettings hain.
3. Project ka editor 6000.7.1f1 hai. Import complete hone dein.
4. Unity Editor ke top menu se MetroDash > Play Metro Dash dabayein.
5. Game tab mein PLAY dabayein. Edit mode mein scene khaali dikh sakta hai.
   Camera, 3D models aur menu Play Mode mein bante hain.

Lite version Unity ke built-in renderer se chalta hai. URP aur uske ambient
occlusion compute shaders is project ka hissa nahi hain. Agar phir bhi masla
aaye to Win+R se %LOCALAPPDATA%\\Unity\\Editor kholein. Editor.log ki aakhri
20 lines mein error dekhein. Log share karne se pehle personal paths chhupa dein.
Unity Editor Play Mode aur platform builds is Cloud PC par verify nahi hue.

''' + read("START_HERE.txt").split("CONTROLS\n",1)[1].split("UNITY HUB\n",1)[0] + "BACKEND\n" + read("START_HERE.txt").split("BACKEND\n",1)[1]
    files['README.md'] = read("README.md").replace("# Metro Dash\n", "# Metro Dash Lite\n").replace(
        'The original Unity 6000.7.1f1 project, package lock, launch scene, company name, application identifier and build shortcuts are retained.',
        'This Unity 6000.7.1f1 variant uses the Built-in Render Pipeline, a vertex-color shader and built-in packages. It retains the original game logic and launch scene controller.').replace(
        'Select MetroDash → Open game scene, then press Play.', 'Select MetroDash → Play Metro Dash.').replace(
        'URP shader compilation','Built-in shader compilation')
    for directory in ['Assets', 'ProjectSettings', 'Source/Tests', 'Source/Web', 'Source/Art', 'Source/Licenses']:
        for p in sorted((ROOT / directory).rglob('*')):
            if not p.is_file():
                continue
            name = p.relative_to(ROOT).as_posix()
            if name.startswith(('Assets/Settings/', 'Assets/Settings.meta', 'ProjectSettings/ShaderGraphSettings.',
                                'ProjectSettings/URPProjectSettings.')) or '__pycache__' in name:
                continue
            if p.suffix in ('.pyc', '.pyo'):
                continue
            if name not in files:
                files[name] = p.read_bytes()
    for name in ('Backend/server.py', 'Start-Server.cmd', 'Build/MetroDash.html', 'package.json', 'package-lock.json', '.gitignore'):
        files[name] = (ROOT / name).read_bytes()
    for path, blob in files.items():
        if path.startswith(('Assets/', 'ProjectSettings/', 'Packages/')) and not path.endswith(('.bytes','.ogg')):
            data = blob if isinstance(blob, str) else blob.decode()
            for term in ('GTAO', 'UniversalRenderPipeline', 'render-pipelines.', 'UniversalPipeline', 'ScreenSpaceAmbientOcclusion',
                         'ShaderGraphSettings','42244eac3d92497eb7dd4ad591a29e19'):
                assert term.lower() not in data.lower(), (path,term)
    with ZipFile(destination, 'w', compression=ZIP_DEFLATED, compresslevel=8) as z:
        for filename, blob in sorted(files.items()):
            z.writestr(f'{NAME}/{filename}', blob)
    with ZipFile(destination) as z:
        assert z.testzip() is None
        print('Checked', len(z.namelist()), 'files in', destination)


if __name__ == '__main__':
    build(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT/'Build/MetroDash-Unity-Lite.zip')
