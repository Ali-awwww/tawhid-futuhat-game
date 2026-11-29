// اقتصاد المعركة — ذهب فقط (وثيقة التوازن §2)
// 450 بداية، 4 بقع/طرف، عاملان/بقعة، كيس 100، 5 ذهب/ث، دخل الراية +5/ث/مستوى، سقف سكان 50
(function () {
  'use strict';
  window.TF = window.TF || {};
  TF.Economy = function (side, bannerX, dir) {
    this.side = side;                 // 'us' | 'enemy'
    this.gold = TF.START_GOLD;
    this.popUsed = 0;
    this.popCap = TF.POP_CAP;
    this.bannerIncomeLvl = 0;         // مستوى ترقية دخل الراية (للاعب فقط)
    this._incomeAcc = 0;
    // بقع الذهب: 4 بقع قرب الراية
    this.spots = [];
    for (var i = 0; i < TF.GOLD_SPOTS; i++) {
      this.spots.push({ x: bannerX + dir * (420 + i * 170), miners: [], id: side + '-spot-' + i });
    }
  };
  TF.Economy.prototype.freeSpot = function () {
    for (var i = 0; i < this.spots.length; i++) {
      if (this.spots[i].miners.length < TF.MINERS_PER_SPOT) return this.spots[i];
    }
    return null;
  };
  TF.Economy.prototype.canAfford = function (cost) { return this.gold >= cost; };
  TF.Economy.prototype.spend = function (cost) {
    if (this.gold < cost) { TF.sfx('support-reject'); return false; } // طرقة رفض منخفضة — لا صوت النقر الناجح (ت-2)
    this.gold -= cost; return true;
  };
  TF.Economy.prototype.deposit = function (n) { this.gold += n; };
  TF.Economy.prototype.update = function (dt) {
    // dt بالثواني — كل التوقيتات بـ delta time
    // (إصلاح 0847 §3-ج): ترقية دخل الراية كانت +1 ذهب/ث/مستوى مقابل 500 دينار
    // للخط كاملاً — استردادها ~139 دقيقة زمن معركة، وأسوأ ~6× من المعول بنفس
    // الثمن (+17/ث). صارت +5/ث/مستوى (15/ث كحد أقصى): الاسترداد ~28 دقيقة
    // للخط كاملاً، وما زالت أضعف من المعول — القرار #68 معلّق لعلي (رفع الأثر؟
    // خفض السعر؟ حذف الخط؟) وهذا التنفيذ خيار (أ).
    var income = 5 * this.bannerIncomeLvl; // ترقية دخل الراية: +5 ذهب/ث لكل مستوى
    if (income > 0) {
      this._incomeAcc += income * dt;
      var whole = Math.floor(this._incomeAcc);
      if (whole > 0) { this.gold += whole; this._incomeAcc -= whole; }
    }
  };
})();
