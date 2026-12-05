"""Generate anonymized fixtures that mirror the real Instagram export format (checked on a Dec 2026 export).

Real-format notes reproduced here:
- followers_*.json: top-level array, username in string_list_data[0].value, empty title,
  href https://www.instagram.com/<username>
- following.json: object with relationships_following, username in title, no value,
  href https://www.instagram.com/_u/<username>
- Other lists (pending requests, recently unfollowed, ...): label_values with LOCALIZED labels
  (FR: "URL", "Nom", "Nom de profil"). "URL" is the bio website, not the Instagram profile.
- Display names are mojibake: UTF-8 bytes decoded as Latin-1.
"""
import json
import random
import zipfile
from pathlib import Path

random.seed(42)
BASE_TS = 1_700_000_000
OUT = Path("tests/fixtures")


def mojibake(text: str) -> str:
    # Reproduce Meta's encoding bug: UTF-8 bytes read as Latin-1
    return text.encode("utf-8").decode("latin-1")


def follower(username: str, ts: int) -> dict:
    return {
        "title": "",
        "media_list_data": [],
        "string_list_data": [
            {"href": f"https://www.instagram.com/{username}", "value": username, "timestamp": ts}
        ],
    }


def following(username: str, ts: int) -> dict:
    return {
        "title": username,
        "string_list_data": [{"href": f"https://www.instagram.com/_u/{username}", "timestamp": ts}],
    }


def labeled(username: str, display: str, website: str, ts: int, labels=("URL", "Nom", "Nom de profil")) -> dict:
    return {
        "timestamp": ts,
        "media": [],
        "label_values": [
            {"label": labels[0], "value": website},
            {"label": labels[1], "value": mojibake(display)},
            {"label": labels[2], "value": username},
        ],
    }


def write(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=True), encoding="utf-8")


def build_case(folder: Path, n_mutual: int, n_not_back: int, n_fans: int, split_followers: bool = False) -> dict:
    mutual = [f"mutual_{i:03d}" for i in range(n_mutual)]
    not_back = [f"notback_{i:03d}" for i in range(n_not_back)]
    fans = [f"fan_{i:03d}" for i in range(n_fans)]
    followers = [follower(u, BASE_TS + i * 3600) for i, u in enumerate(mutual + fans)]
    following_list = [following(u, BASE_TS + i * 3600) for i, u in enumerate(mutual + not_back)]
    random.shuffle(followers)
    random.shuffle(following_list)
    base = folder / "connections" / "followers_and_following"
    if split_followers:
        half = len(followers) // 2
        write(base / "followers_1.json", followers[:half])
        write(base / "followers_2.json", followers[half:])
    else:
        write(base / "followers_1.json", followers)
    write(base / "following.json", {"relationships_following": following_list})
    names = ["Léa Martin", "Chloé", "José Núñez", "Zoë 🌸", "", "Studio Café"]
    write(base / "pending_follow_requests.json",
          [labeled(f"pending_{i:02d}", names[i % len(names)], "", BASE_TS + i) for i in range(3)])
    write(base / "recently_unfollowed_profiles.json",
          [labeled(f"gone_{i:02d}", names[(i + 2) % len(names)], "https://linktr.ee/example" if i == 0 else "", BASE_TS + i)
           for i in range(3)])
    return {"mutuals": n_mutual, "notFollowingBack": n_not_back, "fans": n_fans,
            "followers": n_mutual + n_fans, "following": n_mutual + n_not_back}


def zip_dir(src: Path, dest: Path, root_name: str) -> None:
    with zipfile.ZipFile(dest, "w", zipfile.ZIP_DEFLATED) as zf:
        for f in sorted(src.rglob("*")):
            if f.is_file():
                zf.write(f, Path(root_name) / f.relative_to(src))


def main() -> None:
    expected = {}
    expected["nominal"] = build_case(OUT / "nominal", n_mutual=6, n_not_back=4, n_fans=3)
    expected["multi-file"] = build_case(OUT / "multi-file", n_mutual=10, n_not_back=5, n_fans=7, split_followers=True)
    expected["demo"] = build_case(OUT / "demo", n_mutual=420, n_not_back=310, n_fans=270)

    # English export: same structure, English labels on the label_values files
    en = OUT / "english-labels" / "connections" / "followers_and_following"
    write(en / "followers_1.json", [follower("alpha_user", BASE_TS)])
    write(en / "following.json", {"relationships_following": [following("alpha_user", BASE_TS), following("beta_user", BASE_TS)]})
    write(en / "pending_follow_requests.json",
          [labeled("pending_en", "Renée", "", BASE_TS, labels=("URL", "Name", "Username"))])
    expected["english-labels"] = {"mutuals": 1, "notFollowingBack": 1, "fans": 0, "followers": 1, "following": 2}

    # Error cases
    html = OUT / "html-export" / "connections" / "followers_and_following"
    html.mkdir(parents=True, exist_ok=True)
    (html / "followers_1.html").write_text("<html><body><a href='https://www.instagram.com/x'>x</a></body></html>", encoding="utf-8")
    (html / "following.html").write_text("<html><body></body></html>", encoding="utf-8")
    missing = OUT / "missing-following" / "connections" / "followers_and_following"
    write(missing / "followers_1.json", [follower("lonely_user", BASE_TS)])
    corrupt = OUT / "invalid-json" / "connections" / "followers_and_following"
    corrupt.mkdir(parents=True, exist_ok=True)
    (corrupt / "followers_1.json").write_text("[{\"title\": \"\",", encoding="utf-8")
    (corrupt / "following.json").write_text("{}", encoding="utf-8")

    # Zip every case like a real export archive
    zips = OUT / "zips"
    zips.mkdir(parents=True, exist_ok=True)
    for case in ["nominal", "multi-file", "demo", "english-labels", "html-export", "missing-following", "invalid-json"]:
        zip_dir(OUT / case, zips / f"{case}.zip", f"instagram-fixture-{case}")
    with zipfile.ZipFile(zips / "empty.zip", "w"):
        pass

    write(OUT / "expected.json", expected)


if __name__ == "__main__":
    main()
