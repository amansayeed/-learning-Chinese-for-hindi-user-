# -*- coding: utf-8 -*-
"""Deep linguistic audit & verified fixes for TOCFL 8,000 (Chinese, English, Hindi)."""
from __future__ import annotations

import json
import re
from pathlib import Path

from category_taxonomy import apply_taxonomy_to_payload, write_dataset, write_taxonomy_js

ROOT = Path(__file__).resolve().parents[1]
TOCFL_8000_JSON = ROOT / "data" / "tocfl-8000.json"
TOCFL_8000_JS = ROOT / "data" / "tocfl-8000.js"
TOCFL_CCCC_JSON = ROOT / "data" / "tocfl-cccc.json"
TOCFL_CCCC_JS = ROOT / "data" / "tocfl-cccc.js"

# Verified manual linguistic corrections keyed by exact word ID.
# Each entry was individually checked across Chinese (Taiwan Mandarin), English, and Hindi.
VERIFIED_FIXES: dict[str, dict[str, str]] = {
    # --- Pinyin tone-placement & missing-tone fixes ---
    "tocfl8k-novice-1-00067": {
        "pinyin": "piàoliang",
        "english": "pretty; beautiful",
        "hindi": "सुंदर; खूबसूरत",
    },
    "tocfl8k-level-2-01219": {
        "pinyin": "bǐfāngshuō",
        "english": "for example; for instance",
        "hindi": "उदाहरण के लिए",
    },
    "tocfl8k-level-1-00678": {
        "pinyin": "chàbuduō",
        "english": "almost; nearly; more or less",
        "hindi": "लगभग; करीब-करीब",
    },
    # --- Corrupted / truncated English gloss fixes ---
    "tocfl8k-novice-1-00121": {
        "english": "this; these",
        "hindi": "यह; ये",
    },
    "tocfl8k-level-1-00609": {
        "english": "what to do; how to handle it",
        "hindi": "क्या किया जाए; कैसे निपटें",
    },
    "tocfl8k-level-1-00731": {
        "english": "like that; in that way; so; then",
        "hindi": "उस तरह; वैसा; तो फिर",
    },
    "tocfl8k-level-1-00732": {
        "english": "so; such; like this; this way",
        "hindi": "ऐसा; इस तरह; इतना",
    },
    "tocfl8k-level-3-01811": {
        "english": "it's nothing; never mind; nothing much",
        "hindi": "कोई बात नहीं; कुछ नहीं",
    },
    "tocfl8k-level-3-01841": {
        "english": "like that; in that way; so; then",
        "hindi": "उस तरह; वैसा; तो फिर",
    },
    "tocfl8k-level-4-02967": {
        "english": "what are you doing?; why?",
        "hindi": "क्या कर रहे हो?; क्यों?",
    },
    "tocfl8k-level-4-02427": {
        "english": "pound (unit of weight); scale; to weigh",
        "hindi": "पाउंड (वज़न की इकाई); तराजू; तौलना",
    },
    "tocfl8k-level-5-05225": {
        "english": "nauseous; disgusted; sickening",
        "hindi": "मतली आना; घिनौना",
    },
    "tocfl8k-level-5-06092": {
        "english": "riddle; mystery; puzzle",
        "hindi": "पहेली; रहस्य",
    },
    "tocfl8k-level-5-06604": {
        "english": "salesperson; shop assistant",
        "hindi": "विक्रेता; दुकान का कर्मचारी",
    },
    # --- Homonym disambiguation fixes (25 homonym groups) ---
    "tocfl8k-level-3-01559": {  # 好 hào
        "english": "to be fond of; to like; to be prone to",
        "hindi": "शौकीन होना; पसंद करना; प्रवृत्ति होना",
    },
    "tocfl8k-level-4-03488": {  # 了 liǎo
        "english": "to finish; to settle; to understand; (potential complement) able to",
        "hindi": "पूरा करना; सुलझाना; समझना; संभव होना",
    },
    "tocfl8k-novice-1-00158": {  # 得 de
        "english": "structural particle linking a verb or adjective to its degree/result complement",
        "hindi": "संरचनात्मक कण (क्रिया को पूरक से जोड़ने वाला)",
    },
    "tocfl8k-novice-2-00392": {  # 得 děi
        "english": "must; have to; ought to; to need to",
        "hindi": "ज़रूर; करना पड़ना; आवश्यक होना",
    },
    "tocfl8k-level-3-01394": {  # 得 dé
        "english": "to obtain; to get; to gain; to acquire",
        "hindi": "प्राप्त करना; पाना; हासिल करना",
    },
    "tocfl8k-level-3-01641": {  # 教 jiào
        "english": "teaching; religion; doctrine; to instruct",
        "hindi": "शिक्षा; धर्म; उपदेश; सिखाना",
    },
    "tocfl8k-novice-2-00281": {  # 還 hái
        "english": "still; yet; also; in addition; fairly",
        "hindi": "अभी भी; फिर भी; और भी; काफी",
    },
    "tocfl8k-level-1-00407": {  # 哪 na
        "english": "emphatic sentence-final particle (variant of 啊 after -n)",
        "hindi": "वाक्य के अंत में ज़ोर देने वाला कण",
    },
    "tocfl8k-level-4-04643": {  # 中 zhòng
        "english": "to hit (a target); to win (a prize); to be affected by",
        "hindi": "निशाना लगना; जीतना; शिकार होना",
    },
    "tocfl8k-level-1-00537": {  # 長 zhǎng
        "english": "to grow; to develop; elder; chief; head",
        "hindi": "बढ़ना; बड़ा होना; प्रमुख; वरिष्ठ",
    },
    "tocfl8k-level-1-00486": {  # 行 háng
        "english": "row; line; profession; trade; business firm",
        "hindi": "पंक्ति; कतार; पेशा; व्यवसाय",
    },
    "tocfl8k-level-1-00526": {  # 地 dì
        "english": "earth; ground; land; field; place",
        "hindi": "पृथ्वी; ज़मीन; भूमि; स्थान",
    },
    "tocfl8k-level-4-02618": {  # 重 chóng
        "english": "to repeat; again; double; layer",
        "hindi": "दोहराना; फिर से; दुगुना; परत",
    },
    "tocfl8k-level-3-02349": {  # 種 zhòng
        "english": "to plant; to grow; to cultivate; to sow",
        "hindi": "बोना; उगाना; खेती करना",
    },
    "tocfl8k-level-2-00792": {  # 差 chà
        "pinyin": "chà",
        "english": "to lack; short of; poor; inferior; to differ from",
        "hindi": "कम होना; खराब; घटिया; अंतर होना",
    },
    "tocfl8k-level-4-02558": {  # 差 chā
        "english": "difference; discrepancy; error; margin",
        "hindi": "अंतर; भेद; त्रुटि",
    },
    "tocfl8k-level-2-00844": {  # 假 jià
        "english": "vacation; holiday; leave of absence",
        "hindi": "छुट्टी; अवकाश",
    },
    "tocfl8k-level-2-01158": {  # 炸 zhá
        "english": "to deep-fry",
        "hindi": "तलना; डीप फ्राई करना",
    },
    "tocfl8k-level-3-02331": {  # 炸 zhà
        "english": "to explode; to burst; to bomb; to blow up",
        "hindi": "विस्फोट होना; फटना; बम गिराना",
    },
    "tocfl8k-level-2-01200": {  # 空 kōng
        "english": "empty; sky; air; in vain",
        "hindi": "खाली; आकाश; हवा; व्यर्थ",
    },
    "tocfl8k-level-4-03413": {  # 空 kōng
        "english": "empty; sky; air; hollow",
        "hindi": "खाली; आकाश; खोखला",
    },
    "tocfl8k-level-2-01201": {  # 空 kòng
        "english": "free time; spare; blank space; gap; to leave empty",
        "hindi": "खाली समय; फ़ुर्सत; रिक्त स्थान",
    },
    "tocfl8k-level-4-03414": {  # 空 kòng/kòngr
        "english": "free time; spare; blank space; gap",
        "hindi": "खाली समय; फ़ुर्सत; रिक्त स्थान",
    },
    "tocfl8k-level-4-02719": {  # 當 dàng
        "english": "proper; appropriate; to treat as; to pawn; that very (day/year)",
        "hindi": "उचित; मानना; गिरवी रखना; उसी",
    },
    "tocfl8k-level-3-01378": {  # 倒 dǎo
        "english": "to fall; to collapse; to topple; to go bankrupt",
        "hindi": "गिरना; ढहना; दिवालिया होना",
    },
    "tocfl8k-level-3-01381": {  # 倒 dào
        "english": "to pour; to invert; upside down; on the contrary",
        "hindi": "उड़ेलना; उल्टा करना; इसके विपरीत",
    },
    "tocfl8k-level-4-03997": {  # 數 shù
        "english": "number; figure; quantity; several; fate",
        "hindi": "संख्या; अंक; मात्रा; कई",
    },
    "tocfl8k-level-3-02112": {  # 為 wèi
        "english": "for; because of; in order to; on behalf of",
        "hindi": "के लिए; के कारण; के वास्ते",
    },
    "tocfl8k-level-5-06813": {  # 為 wéi
        "english": "to be; to become; to act as; to serve as; by",
        "hindi": "होना; बनना; के रूप में काम करना; द्वारा",
    },
    "tocfl8k-level-4-02595": {  # 稱 chēng
        "english": "to call; to name; to weigh; to praise; to claim",
        "hindi": "कहना; नाम लेना; तौलना; प्रशंसा करना",
    },
    "tocfl8k-level-5-04985": {  # 稱 chèng
        "english": "to fit; to match; steelyard; balance scale",
        "hindi": "अनुकूल होना; मेल खाना; तराजू",
    },
    "tocfl8k-level-4-02629": {  # 處 chù
        "english": "place; location; department; office; point",
        "hindi": "स्थान; जगह; विभाग; कार्यालय",
    },
    "tocfl8k-level-4-02630": {  # 處 chǔ
        "english": "to get along with; to deal with; to be situated in; to reside",
        "hindi": "मिल-जुलकर रहना; निपटना; स्थित होना",
    },
    "tocfl8k-level-5-05033": {  # 處 chǔ
        "english": "to deal with; to punish; to be situated in",
        "hindi": "निपटना; दंडित करना; स्थित होना",
    },
    "tocfl8k-level-5-05332": {  # 縫 fèng
        "english": "seam; crack; crevice; gap; slit",
        "hindi": "दरार; सिलाई का जोड़; खाली जगह",
    },
    "tocfl8k-level-4-04096": {  # 調 tiáo
        "english": "to adjust; to mix; to regulate; to harmonize",
        "hindi": "समायोजित करना; मिलाना; संतुलित करना",
    },
    "tocfl8k-level-5-05169": {  # 調 diào
        "english": "to transfer; to shift; tune; tone; accent",
        "hindi": "स्थानांतरित करना; धुन; स्वर; लहजा",
    },
    # --- Proper-noun / county / surname-poisoned TOCFL 8,000 fixes ---
    "tocfl8k-level-2-01020": {
        "english": "hot spring; spa",
        "hindi": "गर्म पानी का झरना; स्पा",
    },
    "tocfl8k-level-3-01234": {
        "english": "stable; quiet; settled; peaceful",
        "hindi": "स्थिर; शांत; व्यवस्थित",
    },
    "tocfl8k-level-3-01673": {
        "english": "to pass through; to undergo; classics; scripture",
        "hindi": "गुज़रना; अनुभव करना; धर्मग्रंथ; शास्त्र",
    },
    "tocfl8k-level-3-01837": {
        "english": "tree; wood; timber; numb",
        "hindi": "पेड़; लकड़ी; सुन्न",
    },
    "tocfl8k-level-3-02177": {
        "english": "to thank; to apologize; to decline; to wither",
        "hindi": "धन्यवाद देना; क्षमा माँगना; मुरझाना",
    },
    "tocfl8k-level-4-02585": {
        "english": "superhuman; extraordinary person; Superman",
        "hindi": "अतिमानव; असाधारण व्यक्ति; सुपरमैन",
    },
    "tocfl8k-level-4-02788": {
        "english": "fourth (in sequence); small cube/diced piece; adult male",
        "hindi": "चौथा; छोटा चौकोर टुकड़ा; वयस्क पुरुष",
    },
    "tocfl8k-level-4-02942": {
        "english": "prosperous; wealthy; well-to-do; affluent",
        "hindi": "समृद्ध; धनी; संपन्न",
    },
    "tocfl8k-level-4-02976": {
        "english": "brilliant; wise; skilled; superior",
        "hindi": "प्रतिभाशाली; चतुर; कुशल; श्रेष्ठ",
    },
    "tocfl8k-level-4-03193": {
        "english": "to help each other; mutual aid",
        "hindi": "आपसी सहायता; एक-दूसरे की मदद करना",
    },
    "tocfl8k-level-4-03525": {
        "english": "to discuss; theory; view; opinion; essay",
        "hindi": "चर्चा करना; सिद्धांत; विचार; निबंध",
    },
    "tocfl8k-level-4-03695": {
        "english": "rather; quite; considerably",
        "hindi": "काफी; पर्याप्त; बहुत हद तक",
    },
    "tocfl8k-level-4-03843": {
        "english": "to hold; to contain; to allow; appearance; countenance",
        "hindi": "समाना; अनुमति देना; रूप-रंग",
    },
    "tocfl8k-level-4-03866": {
        "english": "sand; granule; hoarse; raspy",
        "hindi": "रेत; कण; कर्कश (आवाज़)",
    },
    "tocfl8k-level-4-03938": {
        "english": "world; life; age; era; generation",
        "hindi": "संसार; जीवन; युग; पीढ़ी",
    },
    "tocfl8k-level-4-04000": {
        "english": "to play with; to juggle; to wield; to put on airs",
        "hindi": "खेलना; करतब दिखाना; नखरे करना",
    },
    "tocfl8k-level-4-04204": {
        "english": "warm; lukewarm; temperature; gentle; to review",
        "hindi": "गुनगुना; गर्म; तापमान; सौम्य",
    },
    "tocfl8k-level-4-04244": {
        "english": "each other; one another; mutually",
        "hindi": "आपस में; एक-दूसरे से; परस्पर",
    },
    "tocfl8k-level-4-04342": {
        "english": "to allow; to permit; to promise; perhaps",
        "hindi": "अनुमति देना; वादा करना; शायद",
    },
    "tocfl8k-level-4-04671": {
        "english": "strong; robust; sturdy; to strengthen",
        "hindi": "मज़बूत; बलवान; सुदृढ़ करना",
    },
    "tocfl8k-level-4-04401": {
        "english": "easy; amiable; to change; to exchange",
        "hindi": "आसान; सरल; बदलना; विनिमय करना",
    },
    "tocfl8k-level-5-04749": {
        "english": "peaceful; tranquil; calm; serene",
        "hindi": "शांत; सुखद; निर्विघ्न",
    },
    "tocfl8k-level-5-04804": {
        "english": "to surge forward; to gallop; to rush ahead",
        "hindi": "उमड़ना; तेज़ी से दौड़ना; उछाल मारना",
    },
    "tocfl8k-level-5-05009": {
        "english": "hatred; animosity; enmity; foe",
        "hindi": "शत्रुता; बैर; दुश्मनी",
    },
    "tocfl8k-level-5-05083": {
        "english": "to attain; to reach; to arrive at; to amount to",
        "hindi": "पहुँचना; प्राप्त करना; पूरा करना",
    },
    "tocfl8k-level-5-05117": {
        "english": "fresh water; potable water; Tamsui (New Taipei, Taiwan)",
        "hindi": "मीठा पानी; ताज़ा पानी; तामसुई (ताइवान)",
    },
    "tocfl8k-level-5-05269": {
        "english": "neat and square; upright; straightforward",
        "hindi": "चौकोर; सुव्यवस्थित; ईमानदार और सीधा",
    },
    "tocfl8k-level-5-05409": {
        "english": "bow (weapon); to bend; to arch",
        "hindi": "धनुष; झुकना; मेहराब बनाना",
    },
    "tocfl8k-level-5-05468": {
        "english": "Taoist temple; view; outlook; to observe",
        "hindi": "ताओ मंदिर; दृष्टिकोण; देखना",
    },
    "tocfl8k-level-5-05538": {
        "english": "what; how; why; which (literary)",
        "hindi": "क्या; कैसे; क्यों; कौन सा",
    },
    "tocfl8k-level-5-05585": {
        "english": "bosom; heart; mind; to cherish; to harbor",
        "hindi": "हृदय; मन; संजोना; भावना रखना",
    },
    "tocfl8k-level-5-05662": {
        "english": "to calculate; to count; plan; meter; gauge",
        "hindi": "गणना करना; योजना; मापक यंत्र",
    },
    "tocfl8k-level-5-05830": {
        "english": "to reside; to live; to dwell; residence",
        "hindi": "निवास करना; रहना; आवास",
    },
    "tocfl8k-level-5-05904": {
        "english": "hole; opening; aperture; pore",
        "hindi": "छेद; छिद्र; सूराख",
    },
    "tocfl8k-level-5-05937": {
        "english": "guest; visitor; distinguished guest",
        "hindi": "अतिथि; मेहमान; आगंतुक",
    },
    "tocfl8k-level-5-05954": {
        "english": "thunder; mine (explosive)",
        "hindi": "गर्जना; बिजली कड़कना; बारूदी सुरंग",
    },
    "tocfl8k-level-5-05971": {
        "english": "natural sciences; Neo-Confucianism (School of Principle)",
        "hindi": "प्राकृतिक विज्ञान; नव-कन्फ़्यूशी दर्शन",
    },
    "tocfl8k-level-5-05999": {
        "english": "painted facial makeup in traditional Chinese opera",
        "hindi": "पारंपरिक चीनी ओपेरा का चेहरा शृंगार",
    },
    "tocfl8k-level-5-06081": {
        "english": "measure word for small objects (coins, rings, medals, badges)",
        "hindi": "छोटी वस्तुओं (सिक्के, अंगूठी, पदक) के लिए माप शब्द",
    },
    "tocfl8k-level-5-06132": {
        "english": "ink; ink stick; dark black",
        "hindi": "स्याही; काली स्याही",
    },
    "tocfl8k-level-5-06270": {
        "english": "to open; to start; to initiate; to enlighten",
        "hindi": "खोलना; प्रारंभ करना; प्रेरित करना",
    },
    "tocfl8k-level-5-06386": {
        "english": "rich; abundant; to forgive; to spare",
        "hindi": "समृद्ध; प्रचुर; क्षमा करना",
    },
    "tocfl8k-level-5-06390": {
        "english": "benevolence; charity; compassion; kindness",
        "hindi": "दयालुता; परोपकार; करुणा",
    },
    "tocfl8k-level-5-06460": {
        "english": "still; yet; fairly; to value; to esteem",
        "hindi": "अभी भी; फिर भी; महत्व देना",
    },
    "tocfl8k-level-5-06527": {
        "english": "flourishing; prosperous; vigorous; abundant; grand",
        "hindi": "समृद्ध; भव्य; प्रचुर; फलता-फूलता",
    },
    "tocfl8k-level-5-06677": {
        "english": "peace and security; peaceful; tranquil",
        "hindi": "शांति और सुरक्षा; शांत",
    },
    "tocfl8k-level-5-06751": {
        "english": "of one mind; united; concentric",
        "hindi": "एकमत; एकजुट; संकेंद्रित",
    },
    "tocfl8k-level-5-06868": {
        "english": "woven mat; seat; banquet; feast",
        "hindi": "चटाई; आसन; भोज; दावत",
    },
    "tocfl8k-level-5-06966": {
        "english": "prosperous; thriving; flourishing; brisk (business)",
        "hindi": "समृद्ध; फलता-फूलता; उन्नत",
    },
    "tocfl8k-level-5-06993": {
        "english": "to allow; to permit; to promise; perhaps",
        "hindi": "अनुमति देना; वादा करना; शायद",
    },
    "tocfl8k-level-5-07271": {
        "english": "eldest son",
        "hindi": "सबसे बड़ा बेटा; ज्येष्ठ पुत्र",
    },
    "tocfl8k-level-5-07308": {
        "english": "orthodox; legitimate; traditional",
        "hindi": "परंपरागत; प्रामाणिक; विधिसम्मत",
    },
    "tocfl8k-level-5-07367": {
        "english": "to neutralize; to counteract; neutralization",
        "hindi": "निष्प्रभावी करना; उदासीनीकरण",
    },
    "tocfl8k-level-5-07372": {
        "english": "golden mean; moderation; the Doctrine of the Mean",
        "hindi": "मध्यम मार्ग; संतुलन",
    },
}

CEDICT_BRACKET_RE = re.compile(r"\s*\[[a-zA-Z0-9\s]+\]")
CEDICT_PIPE_RE = re.compile(r"([\u3400-\u9fff]+)\|[\u3400-\u9fff]+")


def clean_english(value: str) -> str:
    text = CEDICT_PIPE_RE.sub(r"\1", value)
    text = CEDICT_BRACKET_RE.sub("", text)
    text = re.sub(r"\s{2,}", " ", text).strip()
    return text


def main() -> None:
    payload8k = json.loads(TOCFL_8000_JSON.read_text(encoding="utf-8"))
    words8k = payload8k["words"]

    manual_applied = 0
    pua_cleaned = 0
    en_cleaned = 0
    category_changed = 0

    before_cats = {w["id"]: w.get("category") for w in words8k}

    for word in words8k:
        wid = word["id"]
        # Remove broken Private Use Area character \uf8f8 from traditional/simplified
        if "\uf8f8" in str(word.get("traditional") or ""):
            word["traditional"] = word["traditional"].replace("\uf8f8", "")
            pua_cleaned += 1
        if "\uf8f8" in str(word.get("simplified") or ""):
            word["simplified"] = word["simplified"].replace("\uf8f8", "")
            pua_cleaned += 1

        if wid in VERIFIED_FIXES:
            for field, val in VERIFIED_FIXES[wid].items():
                word[field] = val
            manual_applied += 1

        cleaned = clean_english(str(word.get("english") or ""))
        if cleaned != word.get("english"):
            word["english"] = cleaned
            en_cleaned += 1

    apply_taxonomy_to_payload(payload8k, expected_count=7517)
    for word in words8k:
        if word.get("category") != before_cats.get(word["id"]):
            category_changed += 1

    write_dataset(payload8k, TOCFL_8000_JSON, TOCFL_8000_JS, "__TOCFL_8000__")

    payload_cc = json.loads(TOCFL_CCCC_JSON.read_text(encoding="utf-8"))
    apply_taxonomy_to_payload(payload_cc, expected_count=1197)
    write_dataset(payload_cc, TOCFL_CCCC_JSON, TOCFL_CCCC_JS, "__TOCFL_CCCC__")
    write_taxonomy_js(ROOT / "js" / "category-taxonomy.js")

    print(
        json.dumps(
            {
                "manualLinguisticFixes": manual_applied,
                "puaCharsCleaned": pua_cleaned,
                "englishBracketLeaksCleaned": en_cleaned,
                "tocfl8kCategoriesRefined": category_changed,
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
