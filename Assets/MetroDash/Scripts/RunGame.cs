using System;
using System.Collections.Generic;

namespace MetroDash
{
    public interface IPlatform
    {
        int Read(string key, int fallback);
        void Save(string key, int value);
        void Audio(string cue);
        void Submit(int metres, int coins, int level);
        void Refresh();
        int Rank(int index);
        void Camera(double x, double y, double z, double yaw, double pitch, double fov);
        void Model(string id, double x, double y, double z, double pitch, double yaw, double roll, double sx, double sy, double sz);
        void Image(string id, double x, double y, double w, double h, double opacity);
    }

    public sealed class Item
    {
        public int kind, lane;
        public double y, z;
        public bool gone;
        public Item(int type, int rail, double distance, double height)
        {
            kind = type;
            lane = rail;
            z = distance;
            y = height;
        }
    }

    // Platform-independent simulation and scene layout. World motion is relative to the runner.
    public sealed class RunGame
    {
        public IPlatform port;
        public List<Item> items = new List<Item>();
        public int characters, tab, runs, totalCoins, claimed, farthest, quality, buttons, avatar, previewAvatar, returnMode;
        public bool committed = true;
        public int mode, difficulty, best, wallet, outfit, selection, unlocked, target, score, coins, row, seed, muted;
        public double distance, speed, runnerX, foot, vertical, slide, phase, guard, grace, timer, intro, hint, flash;
        public double width, height, nextRow, bounce, deadTime, clickX, clickY, cameraLift, requestJump, cameraX;
        public bool record, tapping, wide;
        public string message = "";
        public string reason = "";
        // 0 depot, 1 running, 2 paused, 3 results, 4 wardrobe, 5 controls, 6 missions, 7 settings, 8 leaderboard
        public void Init(IPlatform platform, int randomSeed)
        {
            port = platform;
            seed = 1 + randomSeed % 65535;
            runs = port.Read("runs", 0);
            totalCoins = port.Read("totalCoins", 0);
            claimed = port.Read("claimed", 0);
            farthest = port.Read("farthest", 0);
            quality = Math.Max(0, Math.Min(3, port.Read("graphicsV3", 3)));
            buttons = port.Read("buttons", 0);
            avatar = port.Read("avatar", 0);
            characters = port.Read("characters", 1);
            best = port.Read("best", 0);
            wallet = port.Read("wallet", 500);
            port.Save("wallet", wallet);
            outfit = port.Read("outfit", 0);
            unlocked = port.Read("skins", 1);
            difficulty = Math.Max(0, Math.Min(2, port.Read("challengeV2", 2)));
            muted = port.Read("muted", 0);
            Home();
        }

        public void FinishRun()
        {
            if (committed) return;
            committed = true;
            runs++;
            farthest = Math.Max(farthest, (int)Math.Floor(distance));
            totalCoins += coins;
            record = score > best;
            best = Math.Max(score, best);
            port.Save("best", best);
            port.Save("farthest", farthest);
            port.Save("wallet", wallet);
            port.Submit((int)Math.Floor(distance), coins, difficulty);
            port.Save("runs", runs);
            port.Save("totalCoins", totalCoins);
        }

        public void Home()
        {
            FinishRun();
            mode = 0;
            previewAvatar = avatar;
            tab = 0;
            selection = outfit;
            items.Clear();
            distance = 0;
            runnerX = 0;
            cameraLift = 0;
            cameraX = 0;
            foot = 0;
            slide = 0;
            flash = 0;
            intro = 0;
            hint = 0;
            phase = 0;
            port.Audio("stop");
        }

        public int Rand(int limit)
        {
            seed = (seed * 25173 + 13849) % 65536;
            return (int)Math.Floor(seed * limit / 65536.0);
        }

        public void StartRun()
        {
            Home();
            mode = 1;
            committed = false;
            target = 0;
            score = 0;
            coins = 0;
            nextRow = difficulty == 2 ? 36 : (difficulty == 1 ? 40 : 44);
            row = 0;
            vertical = 0;
            guard = 0;
            grace = 0;
            deadTime = 0;
            requestJump = 0;
            record = false;
            speed = difficulty == 2 ? 21 : (difficulty == 1 ? 16 : 12);
            for (int j = 0; j < 6; j++) Spawn(6, 0, 10 + j * 2.35, 1);
            if (muted == 0) port.Audio("music");
        }

        public void Spawn(int type, int rail, double z, double y)
        {
            items.Add(new Item(type, rail, z, y));
        }

        // Each wave has a guaranteed route. The first four introduce the controls in order.
        public void Wave(double z)
        {
            int open = Rand(3) - 1;
            int layout = Rand(10);
            int other = open == 0 ? (Rand(2) == 1 ? 1 : -1) : 0;
            int third = -open - other;
            if (row == 0) { layout = 0; open = 1; other = 0; third = -1; }
            if (row == 1) { layout = 1; open = 1; other = 0; third = -1; }
            if (row == 2) { layout = 2; open = 1; other = 0; third = -1; }
            if (row == 3) { layout = 3; open = 1; other = 0; third = -1; }
            bool bridge = layout == 3 || layout == 7;
            bool leap = layout == 1 || layout == 8;
            bool duck = layout == 2 || layout == 9;
            int block = layout == 4 || layout == 6 || (difficulty == 2 && row >= 4 && layout % 3 == 0) ? 4 : 3;
            // Incoming trains advance at 1.34x world speed, reaching the wave on its beat.
            Spawn(block, other, z * (block == 4 ? 1.34 : 1), 0);
            if (row == 0 || layout == 5 || (row > 3 && difficulty == 2 && layout < 7))
                Spawn(3, third, z, 0);
            else if (row > 0 && (difficulty > 0 || row < 4))
                Spawn(1 + Rand(2), third, z, 0);
            if (bridge) Spawn(5, open, z, 0);
            if (leap) Spawn(1, open, z, 0);
            if (duck) Spawn(2, open, z, 0);
            for (int j = -4; j <= (bridge ? 6 : 3); j++)
            {
                double offset = j * 2.24;
                double level = duck ? .61 : 1;
                if (leap) level += Math.Max(0, 1.98 - .055 * offset * offset);
                if (bridge) level += 3.53 * Clamp(1 + offset / 6);
                int pickup = (j == 2 && row % 8 == 7) ? 8 : 6;
                Spawn(pickup, open, z + offset, level);
            }
            row++;
            double interval = difficulty == 2 ? 1.43 : (difficulty == 1 ? 1.87 : 2.19);
            double gap = difficulty == 2 ? 29 : (difficulty == 1 ? 31 : 32);
            nextRow += Math.Max(gap, speed * interval) + (bridge ? 9 : 0);
        }

        public double Clamp(double number)
        {
            return Math.Max(0, Math.Min(1, number));
        }
        public double Mix(double first, double second, double fraction)
        {
            return first + (second - first) * Clamp(fraction);
        }
        public void Cue(string key)
        {
            if (muted == 0) port.Audio(key);
        }
        public void Notice(string value, double seconds)
        {
            message = value; hint = seconds;
        }

        public void Pause()
        {
            if (mode == 1) { mode = 2; port.Audio("stop"); }
        }

        public void Command(string key)
        {
            if (key == "back")
            {
                if (mode == 7) mode = returnMode;
                else if (mode == 1) Pause();
                else if (mode == 2) { mode = 1; Cue("music"); }
                else Home();
                return;
            }
            if (key == "play")
            {
                if (mode == 0 || (mode == 3 && deadTime > .38)) StartRun();
                else if (mode == 2) { mode = 1; Cue("music"); }
                else if (mode == 1) Command("up");
                return;
            }
            if (mode != 1) return;
            if (key == "left") target = Math.Max(-1, target - 1);
            if (key == "right") target = Math.Min(1, target + 1);
            if (key == "up") requestJump = .132;
            if (key == "down")
            {
                slide = .735;
                requestJump = 0;
                if (foot > 0) vertical = -17;
                Cue("swipe");
            }
        }

        public void Crash(int type)
        {
            if (grace > 0) return;
            if (guard > 0)
            {
                guard = 0;
                grace = 1.72;
                flash = .22;
                Notice("saved", 1);
                Cue("power");
                return;
            }
            reason = type == 1 ? "leap" : (type == 2 ? "roll" : "dodge");
            score = (int)Math.Floor(Math.Floor(distance) * (1 + difficulty * .5)) + coins;
            mode = 3;
            flash = .33;
            FinishRun();
            port.Audio("stop");
            Cue("crash");
        }

        public void Tick(double elapsed)
        {
            double remaining = Math.Min(elapsed, .1);
            if (mode != 2 && mode != 7) timer += remaining;
            if (mode == 3) deadTime += remaining;
            hint = Math.Max(0, hint - remaining);
            flash = Math.Max(0, flash - remaining);
            bounce = Math.Max(0, bounce - remaining);
            while (remaining > .000001 && mode == 1)
            {
                double dt = Math.Min(1.0 / 120, remaining);
                Step(dt);
                remaining -= dt;
            }
        }

        public void Step(double dt)
        {
            intro += dt;
            double startSpeed = difficulty == 2 ? 21 : (difficulty == 1 ? 16 : 12);
            double speedGain = difficulty == 2 ? 16 : (difficulty == 1 ? 12 : 9);
            double acceleration = difficulty == 2 ? .019 : (difficulty == 1 ? .011 : .007);
            speed = startSpeed + Math.Min(speedGain, distance * acceleration);
            double travel = dt * speed;
            distance += travel;
            nextRow -= travel;
            while (nextRow <= 115) Wave(nextRow);
            phase += dt * (11.2 + speed * .257);
            slide = Math.Max(0, slide - dt);
            guard = Math.Max(0, guard - dt);
            grace = Math.Max(0, grace - dt);
            runnerX += Math.Max(-21 * dt, Math.Min(21 * dt, target * 3.35 - runnerX));
            double surface = 0;
            for (int j = items.Count - 1; j >= 0; j--)
            {
                Item it = items[j];
                it.z -= travel * (it.kind == 4 ? 1.34 : 1);
                if (it.z < -28 || it.gone) { items.RemoveAt(j); continue; }
                if (Math.Abs(it.lane * 3.35 - runnerX) > 1.51) continue;
                if (it.kind == 5 && it.z >= 0 && it.z < 6.1)
                    surface = Math.Max(surface, 3.53 * Clamp(1 - it.z / 6));
                if (it.kind >= 3 && it.kind <= 5 && it.z < .25 && it.z > -16 && foot >= 3.29)
                    surface = 3.53;
            }
            if (requestJump > 0 && foot <= surface + .09 && vertical <= 0)
            {
                vertical = 11.65;
                slide = 0;
                requestJump = 0;
                Cue("jump");
            }
            requestJump = Math.Max(0, requestJump - dt);
            vertical -= dt * 28;
            foot = Math.Max(surface, foot + vertical * dt);
            if (foot <= surface) vertical = 0;
            cameraLift = Mix(cameraLift, Math.Min(3.6, foot) * (surface > .1 ? .84 : .32), 1 - Math.Exp(-dt * 7));
            cameraX = Mix(cameraX, runnerX, 1 - Math.Exp(-dt * 8));
            for (int j = 0; j < items.Count; j++)
            {
                Item it = items[j];
                if (it.gone) continue;
                double dx = Math.Abs(it.lane * 3.35 - runnerX);
                if (it.kind >= 6)
                {
                    if (dx < 1.18 && Math.Abs(it.z) < .77 && Math.Abs(foot + 1 - it.y) < 1.62)
                    {
                        it.gone = true;
                        bounce = .18;
                        if (it.kind == 6)
                        {
                            coins++;
                            wallet++;
                            port.Save("wallet", wallet);
                            Cue("coin");
                        }
                        if (it.kind == 8) { guard = 18; Notice("shield", 1.35); Cue("power"); }
                    }
                }
                else if (dx < 1.54)
                {
                    bool hit = (it.kind == 1 && Math.Abs(it.z) < .35 && foot < 1.05)
                        || (it.kind == 2 && Math.Abs(it.z) < .36 && foot < 2.92 && (slide <= 0 || foot > .34))
                        || (it.kind >= 3 && it.z < .27 && it.z > -15.91 && foot < 3.28);
                    if (hit)
                    {
                        Crash(it.kind);
                        if (grace > 0) it.gone = true;
                    }
                    if (mode == 3) break;
                }
            }
            score = (int)Math.Floor(Math.Floor(distance) * (1 + difficulty * .5)) + coins;
        }

        public void Draw(string id, double x, double y, double z, double yaw = 0, double scale = 1)
        {
            port.Model(id, x, y, z, 0, yaw, 0, scale, scale, scale);
        }

        public void Scene(double aspect)
        {
            bool depot = mode == 0 || mode == 4 || mode == 5 || mode == 6 || mode == 8 || (mode == 7 && returnMode == 0);
            bool landscape = aspect >= 1.12;
            double pan = depot ? 0 : Clamp(intro * 1.6);
            pan = pan * pan * (3 - 2 * pan);
            double angle = landscape ? -Math.Min(25, aspect * 10.4) : 0;
            double camX = cameraX * (landscape ? .63 : .85);
            double zoom = landscape ? 1 : Clamp((1.12 - aspect) * 1.5);
            double startFov = landscape ? 44 : 62 + 10 * Clamp((aspect - .48) * 6);
            double runFov = (landscape ? 51 : 55 + 14 * zoom) + Math.Min(7, (speed - 11) * .33);
            double shake = flash * Math.Sin(timer * 53);
            port.Camera(camX + shake, Mix(1.32, 4.02 + cameraLift + .025 * Math.Sin(phase * 2), pan), Mix(-4.68, landscape ? -6.55 : -7.32, pan),
                        angle * (1 - pan), Mix(1.1, 13.25, pan), Mix(startFov, runFov, pan));
            Draw("sky", 0, 0, 0);
            Draw("water", 0, 0, 0);
            Draw("skyline", 0, 0, 81);
            for (int i = -3; i <= 3; i++)
                Draw("cloud", i * 18 + 3 * Math.Sin(timer * .07 + i), 15 + (i * i * 7 % 11), 62 + 3 * i, 0, 1.43 + .23 * Math.Sin(i));
            Draw("blimp", 12 - (timer * .69 % 42), 10 + Math.Sin(timer * .86) * .4, 38, 17, .77);
            for (int i = -1; i <= 7; i++)
            {
                double trackZ = 12 * i - distance % 12;
                Draw("track", 0, 0, trackZ);
                if (quality >= 2 && i <= (quality == 3 ? 5 : 2)) Draw("railDetail", 0, 0, trackZ);
            }
            int segment = (int)Math.Floor(distance / 9);
            for (int i = -1; i <= (quality >= 2 ? 9 : (quality == 1 ? 7 : 6)); i++)
            {
                int n = i + segment + 96;
                double z = i * 9 - distance % 9;
                for (int s = -1; s <= 1; s += 2)
                {
                    double turn = s > 0 ? 180 : 0;
                    if (quality >= 1) Draw("sidewalk", s * 8.48, 0, z, turn);
                    if (quality >= 2 && n % 3 == 1 && i < 5) Draw("avenue", s * 6.87, .26, z + 2, turn);
                    int design = (n * 7 + s * 3) % 17;
                    if (design < 10)
                        Draw("block" + (n + s * 2) % 5, s * (11.54 + .34 * (n % 3)), 0, z, turn);
                    else if (design < 14) Draw("garden", s * 10.5, 0, z, turn);
                    if (design % 3 == 0 || design == 11 || i == 1 && depot)
                        Draw("palm", s * 6.83, 0, z + 1, n * 74, .87 + (n % 3) * .13);
                    if (n % 3 == 0) Draw("light", s * 5.765, 0, z + 2.6, turn);
                }
                if (n % 4 == 2) Draw("arch", 0, 0, z + 2);
            }
            if (depot)
            {
                Draw("ruby", -3.35, 0, 2);
                Draw("aqua", 3.35, 0, 4.7);
                Draw("express", 0, 0, 35);
                for (int i = 0; i < 7; i++) Draw("coin", 0, .85, 5 + i * 2.7, timer * 90 + i * 25);
            }
            else
            {
                for (int j = 0; j < items.Count; j++)
                {
                    Item it = items[j];
                    if (it.gone || it.z > 87 || it.z < -23) continue;
                    double x = it.lane * 3.35;
                    double y = it.y;
                    if (it.kind == 1) Draw("fence", x, 0, it.z);
                    if (it.kind == 2 && (it.z >= -.36 || Math.Abs(x - runnerX) > 1.7)) Draw("gate", x, 0, it.z);
                    if (it.kind >= 3 && it.kind <= 5)
                    {
                        // Keep the chase camera clear when leaving a carriage.
                        if (it.z < -15.91 && Math.Abs(x - runnerX) < 2.1) continue;
                        Draw(it.kind == 4 ? "express" : (it.kind == 5 ? "aqua" : "ruby"), x, 0, it.z);
                        if (it.kind == 5) Draw("ramp", x, 0, it.z);
                    }
                    if (it.kind >= 6 && it.z > -2 && it.z < 65)
                    {
                        double spin = timer * 4.34 + it.z * .15;
                        Draw(it.kind == 6 ? "coin" : "shield", x, y + .087 * Math.Sin(spin), it.z, it.kind == 6 ? spin * 57.2958 : Math.Sin(spin) * 19);
                        double glint = Math.Max(0, Math.Cos(spin * 1.6));
                        if (glint > .12 && it.z < 32) Draw("spark", x + .22, y + .24, it.z - .18, 0, glint * .159);
                    }
                }
            }
            Runner(depot, pan);
        }

        // Articulated rig. The lower leg inherits the upper leg's moving pivot.
        public void Runner(bool depot, double pan)
        {
            int suit = depot ? selection : outfit;
            double bob = depot ? Math.Sin(timer * 3.07) * .021 : .068 * Math.Abs(Math.Sin(phase));
            bool rolling = !depot && slide > 0;
            bool air = !depot && Math.Abs(vertical) > .04;
            double turn = Mix(17 + Math.Sin(timer * 1.51) * 5, 180, pan);
            double lean = depot ? 0 : Math.Max(-1, Math.Min(1, (target * 3.35 - runnerX) * .65));
            double yaw = turn + 14 * lean;
            double hip = foot + .77 + bob;
            double cr = Math.Cos(yaw * .01745329252);
            double sr = Math.Sin(yaw * .01745329252);
            double stride = depot ? 0 : Math.Sin(phase);
            double roll = rolling ? 1 : 0;
            double size = rolling ? .59 : 1;
            double baseY = rolling ? foot + .41 : hip;
            double shadowY = .044;
            if (!depot && foot > 0)
                for (int j = 0; j < items.Count; j++)
                {
                    Item it = items[j];
                    if (it.kind < 3 || it.kind > 5 || Math.Abs(runnerX - it.lane * 3.35) > 1.45 || it.z < -16) continue;
                    if (it.z <= 0) shadowY = 3.599;
                    else if (it.kind == 5 && it.z < 6) shadowY = .116 + (6 - it.z) * .57;
                }
            port.Model("shadow", runnerX, shadowY, 0, 0, 0, 0, 1.316 + (foot - shadowY) * .11, 1, .86 + (foot - shadowY) * .09);
            double leanX = runnerX + lean * .17;
            port.Model("body" + suit, leanX, baseY, 0, depot ? 0 : -12 - roll * 28, yaw + stride * 5, lean * 12, 1, size, 1);
            string head = "head" + suit;
            if (previewAvatar == 1) head = "nova";
            if (previewAvatar == 2) head = "panda";
            if (previewAvatar == 3) head = "bot";
            if (previewAvatar == 4) head = "bunny";
            if (previewAvatar == 5) head = "orbit";
            port.Model(head, leanX + lean * .091, baseY + size * 1.067, rolling ? .403 : (depot ? 0 : .139),
                       depot ? 3 + Math.Cos(timer * 2.41) * 3 : 1, yaw - (depot ? 13 : 0), Math.Sin(timer * 2.3) * 3 + lean * 8, 1, size, 1);
            if (previewAvatar == 0 || previewAvatar == 2) port.Model("tail" + suit, runnerX + .177 * sr, baseY + .03, .177 * cr, 9 * Math.Cos(timer * 7), yaw + Math.Sin(timer * 4.56) * 14, 11 * Math.Sin(timer * 5), 1, size, 1);
            for (int s = -1; s <= 1; s += 2)
            {
                double swing = depot ? s * 6 : (air ? s * 43 + 17 : s * stride * 47 + 7);
                if (rolling) swing = 49;
                double bend = depot ? -3 : (air ? -48 : -Math.Max(9, 47 * (1 - s * Math.Cos(phase))));
                if (rolling) bend = -82;
                double theta = swing * .01745329252;
                double lx = runnerX + s * .17 * cr;
                double lz = -s * .17 * sr;
                port.Model("leg" + suit, lx, baseY, lz, swing, yaw, s * 4, 1, 1, 1);
                port.Model("shoe" + suit, lx - sr * .326 * Math.Sin(theta), baseY - .326 * Math.Cos(theta),
                           lz - cr * .326 * Math.Sin(theta), swing + bend, yaw - s * 9, 0, 1, 1, 1);
                double arm = depot ? 11 + Math.Sin(timer * 3) * s * 6 : -stride * s * 55 + 16;
                if (air) arm = -s * 95 + 24;
                port.Model("arm" + suit, leanX + s * .337 * cr, baseY + .473 * size, -s * .337 * sr, rolling ? 60 : arm, yaw, s * (depot ? 19 : (air ? 32 : 12)), 1, 1, 1);
            }
            if (!depot && (guard > 0 || grace > 0))
            {
                Draw("ring", runnerX, foot + 1.2, 0, 0, 1.388);
                Draw("ring", runnerX, foot + 1.2, 0, timer * 211, 1.346);
            }
            if (!depot && bounce > 0)
            {
                double spread = (.18 - bounce) * 5;
                for (int k = 0; k < (quality >= 2 ? 10 : 5); k++)
                {
                    double angle = k * 2.399 + timer * .5;
                    Draw(k % 3 == 0 ? "spark" : "goldParticle", runnerX + Math.Cos(angle) * spread, foot + 1.1 + Math.Sin(angle) * spread, -.38 - spread * .56, angle * 57, bounce * .72);
                }
            }
            if (!depot && !air)
                for (int j = 0; j < 5; j++)
                {
                    double t = (phase * .2 + j * .2) % 1;
                    Draw("dust", runnerX + (j % 2 == 0 ? .26 : -.26), foot + .098 + t * .13, -.14 - t * 1.57, 0, (1 - t) * .152);
                }
        }

        // The UI uses the same virtual resolution for hit testing and rendering.
        public void Resize(double aspect)
        {
            width = Math.Max(420, 720 * aspect);
            height = width / aspect;
            wide = aspect >= 1.12;
        }
        public void Picture(string id, double x, double y, double w, double h, double opacity = 1)
        {
            if (!tapping) port.Image(id, x - w / 2, y - h / 2, w, h, opacity);
        }
        public bool Button(string id, double x, double y, double w, double h)
        {
            Picture(id, x, y, w, h);
            return tapping && Math.Abs(x - clickX) < w * .5 && Math.Abs(y - clickY) < h * .5;
        }
        public void Tap(double x, double y)
        {
            clickX = x;
            clickY = y;
            tapping = true;
            Hud();
            tapping = false;
        }
        public void Counter(string id, int number, double x, double y, double size = 1)
        {
            Picture(id, x, y, 164 * size, 53 * size);
            string digits = "" + number;
            double advance = Math.Min(19, 102.0 / digits.Length) * size;
            for (int i = 0; i < digits.Length; i++)
                Picture("d" + digits[i], x + 16 * size + (i - (digits.Length - 1) * .5) * advance, y, advance * 1.22, 36 * size);
        }
        public void Hud()
        {
            double mid = width * .5;
            double cy = height * .5;
            double menuX = wide ? width * .282 : mid;
            double bankX = width - 92;
            double rowY = 45;
            if (mode == 0)
            {
                Counter("top", best, 91, rowY, .94);
                if (tapping && clickX < 170 && clickY < 73) { mode = 8; port.Refresh(); return; }
                Counter("bank", wallet, bankX, rowY, .94);
                double buttonsY = width > 520 ? 45 : 109;
                double right = width > 520 ? width - 212 : width - 44;
                if (Button(muted == 0 ? "sound" : "quiet", right, buttonsY, 58, 58))
                {
                    muted = 1 - muted;
                    port.Save("muted", muted);
                    Cue("coin");
                }
                if (Button("help", width > 520 ? right - 72 : 44, buttonsY, 58, 58)) mode = 5;
                double logo = wide ? Math.Min(width * .5, 578) : Math.Min(width * .85, height * .41);
                Picture("logo", menuX, wide ? cy - 102 : height * .19, logo, logo * .582);
                double by = wide ? cy + 172 : height - 123;
                double bottom = wide ? cy + 252 : height - 56;
                if (Button("goalsBtn", menuX - 84, bottom, 157, 56)) mode = 6;
                if (Button("settingsBtn", menuX + 84, bottom, 157, 56)) { returnMode = 0; mode = 7; }
                if (wide) Picture("credit", menuX, bottom + 57, 208, 37);
                else Picture("credit", mid, height - 15, 153, 27);
                if (Button("level" + difficulty, menuX, by - 77, 224, 47))
                {
                    difficulty = (difficulty + (clickX < menuX ? 2 : 1)) % 3;
                    port.Save("challengeV2", difficulty);
                    Cue("coin");
                }
                double pulse = 1 + .017 * Math.Sin(timer * 4);
                if (Button("play", menuX - 44, by, 261 * pulse, 85 * pulse)) StartRun();
                if (Button("closet", menuX + 135, by, 77, 77)) { mode = 4; selection = outfit; }
                return;
            }
            if (mode == 4)
            {
                Counter("bank", wallet, bankX, rowY);
                if (Button("exit", 48, 48, 64, 64)) Home();
                double bar = wide ? cy : height - 109;
                if (Button("switch" + tab, menuX, wide ? cy - 119 : 123, 266, 50))
                {
                    tab = 1 - tab;
                    selection = outfit;
                    previewAvatar = avatar;
                }
                Picture(tab == 0 ? "hero" + previewAvatar : "skin" + selection, menuX, bar - 26, 255, 49);
                if (Button("previous", menuX - 147, bar - 27, 62, 62))
                {
                    if (tab == 0) previewAvatar = (previewAvatar + 5) % 6;
                    else selection = (selection + 3) % 4;
                }
                if (Button("next", menuX + 147, bar - 27, 62, 62))
                {
                    if (tab == 0) previewAvatar = (previewAvatar + 1) % 6;
                    else selection = (selection + 1) % 4;
                }
                int mask = 1 << selection;
                int face = 1 << previewAvatar;
                int price = 0;
                if ((unlocked & mask) == 0) price = selection == 1 ? 100 : (selection == 2 ? 220 : 400);
                if ((characters & face) == 0)
                {
                    if (previewAvatar == 1) price = 1000;
                    if (previewAvatar == 2) price = 3000;
                    if (previewAvatar == 3) price = 6000;
                    if (previewAvatar == 4) price = 12000;
                    if (previewAvatar == 5) price = 30000;
                }
                string action = price == 0 ? "equip" : (tab == 0 ? "char" + previewAvatar : "buy" + selection);
                if (Button(action, menuX, bar + 53, 226, 74))
                {
                    if (wallet >= price)
                    {
                        wallet -= price;
                        unlocked |= mask;
                        characters |= face;
                        outfit = selection;
                        avatar = previewAvatar;
                        port.Save("avatar", avatar);
                        port.Save("characters", characters);
                        port.Save("wallet", wallet);
                        port.Save("skins", unlocked);
                        port.Save("outfit", outfit);
                        Cue("power");
                        Home();
                    }
                    else Notice("short", 1.4);
                }
                if (hint > 0) Picture(message, menuX, wide ? bar - 73 : 178, 254, 35);
                return;
            }
            if (mode == 1)
            {
                if (Button("pause", 45, rowY, 60, 60)) Pause();
                Counter("points", score, bankX, rowY, .93);
                Counter("bank", coins, bankX, rowY + 56, .82 + bounce * .49);
                Counter("range", (int)Math.Floor(distance), 150, rowY, .779);
                if (buttons != 0)
                {
                    if (Button("left", 44, height - 53, 63, 63)) Command("left");
                    if (Button("right", 119, height - 53, 63, 63)) Command("right");
                    if (Button("down", width - 119, height - 53, 63, 63)) Command("down");
                    if (Button("up", width - 44, height - 53, 63, 63)) Command("up");
                }
                if (guard > 0) Picture("fill", 21 + guard * 6, 109, guard * 12, 8);
                if (hint > 0) Picture(message, mid, height - (buttons == 0 ? 79 : 119), 247, 36);
                else if (distance < 169)
                {
                    int goal = 0;
                    double nearest = 100;
                    for (int j = 0; j < items.Count; j++)
                    {
                        Item it = items[j];
                        if (it.kind > 5 || it.z < 0 || it.z > nearest) continue;
                        if (Math.Abs(it.lane * 3.35 - runnerX) > 1.63) continue;
                        nearest = it.z;
                        goal = it.kind;
                    }
                    if (nearest < speed * 1.94 && goal > 0)
                        Picture(goal == 1 ? "leap" : (goal == 2 ? "roll" : (goal == 5 ? "ramp" : "dodge")), mid, height - (buttons == 0 ? 53 : 119), 285, 41);
                }
                if (flash > 0) Picture("white", mid, cy, width, height, flash);
                return;
            }
            Picture("wash", mid, cy, width, height, .55);
            if (mode == 3 && deadTime < .38) { Picture("white", mid, cy, width, height, flash); return; }
            Picture("panel", mid, cy, 384, 456);
            if (mode == 8)
            {
                Picture("leaders", mid, cy - 168, 313, 60);
                if (port.Rank(0) < 0)
                {
                    Picture("offline", mid, cy - 61, 306, 44);
                    Counter("points", best, mid, cy + 9);
                }
                else
                {
                    for (int j = 0; j < 5; j++)
                    {
                        if (port.Rank(j) <= 0) continue;
                        Picture("place" + (j + 1), mid - 100, cy - 112 + j * 44, 52, 43);
                        Counter("points", port.Rank(j), mid + 27, cy - 112 + j * 44, .77);
                    }
                    if (port.Rank(5) > 0)
                    {
                        Picture("rank", mid - 55, cy + 111, 165, 33);
                        Counter("top", port.Rank(5), mid + 81, cy + 111, .65);
                    }
                    else Picture("empty", mid, cy + 111, 286, 39);
                }
                if (Button("ok", mid, cy + 170, 195, 64)) Home();
                return;
            }
            if (mode == 6)
            {
                Picture("goals", mid, cy - 168, 314, 60);
                for (int j = 0; j < 3; j++)
                {
                    double line = cy - 85 + j * 79;
                    int current = j == 0 ? runs : (j == 1 ? totalCoins : farthest);
                    int needed = j == 0 ? 3 : (j == 1 ? 100 : 1000);
                    int reward = j == 0 ? 40 : (j == 1 ? 75 : 150);
                    int bit = 1 << j;
                    double fraction = Clamp(1.0 * current / needed);
                    Picture("goal" + j, mid - 59, line - 7, 188, 40);
                    Picture("wash", mid - 59, line + 19, 170, 7);
                    if (fraction > 0) Picture("fill", mid - 144 + fraction * 85, line + 19, fraction * 170, 7);
                    bool won = (claimed & bit) != 0;
                    if (Button(won ? "earned" : (current >= needed ? "claim" : "wait"), mid + 105, line, 112, 56) && !won && current >= needed)
                    {
                        claimed |= bit;
                        wallet += reward;
                        port.Save("claimed", claimed);
                        port.Save("wallet", wallet);
                        Cue("power");
                    }
                }
                if (Button("ok", mid, cy + 156, 216, 70)) Home();
                return;
            }
            if (mode == 7)
            {
                Picture("settings", mid, cy - 166, 313, 60);
                if (Button("audio" + muted, mid, cy - 87, 291, 54))
                {
                    muted = 1 - muted;
                    port.Save("muted", muted);
                    Cue("coin");
                }
                if (Button("detail" + quality, mid, cy - 24, 291, 54))
                {
                    quality = (quality + 1) % 4;
                    port.Save("graphicsV3", quality);
                }
                if (Button("touch" + buttons, mid, cy + 39, 291, 54))
                {
                    buttons = 1 - buttons;
                    port.Save("buttons", buttons);
                }
                if (Button("ok", mid, cy + 119, 210, 68)) mode = returnMode;
                Picture("credit", mid, cy + 181, 192, 34);
                return;
            }
            if (mode == 5)
            {
                Picture("controls", mid, cy - 164, 311, 60);
                for (int j = 0; j < 5; j++)
                    Picture("help" + (j + 1), mid, cy - 91 + j * 44, 332, 48);
                if (Button("ok", mid, cy + 151, 217, 71)) Home();
                return;
            }
            Picture(mode == 2 ? "paused" : (record ? "record" : "over"), mid, cy - 167, 322, 62);
            Picture("score", mid, cy - 115, 258, 37);
            Counter("points", score, mid, cy - 68, 1.15);
            Counter("bank", coins, mid - 82, cy - 5, .85);
            Counter("range", (int)Math.Floor(distance), mid + 82, cy - 5, .85);
            if (mode == 2 && Button("settingsBtn", mid, cy + 48, 136, 46)) { returnMode = 2; mode = 7; }
            if (mode == 3) Picture(reason, mid, cy + 47, 275, 40);
            if (Button(mode == 2 ? "resume" : "retry", mid, cy + 111, 225, 73)) Command("play");
            if (Button("exitRun", mid, cy + 177, 215, 36)) Home();
        }
    }
}
