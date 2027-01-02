// What stands along the road from Peravoor's Kottiyoor turn over Manathana to Kanichar, in metres from the turn, L or R as one drives on. Written down from the owner's own pictures of it (docs/places/peravoor-kanichar.md);
// none of them is in here, private shops and adverts have names of the game's own. Built by places/Wayside.js (banks, walls, plants, things) and places/Bazaar.js (the shop houses).
// (between 1400 and 2500 m nobody has photographed it yet: ordinary countryside there)
// the road's own line on the map, game x, z
export const LINE = [58950.7,212184,58928.5,212192,58911.8,212199,58888.5,212207,58839.4,212223,58790.5,212227,58771.5,212233,58756.6,212240,58741.4,212250,58727.7,212262,58714.5,212275,58608.2,212425,58567.1,212467,58508.9,212528,58470,212544,58436.5,212558,58370.2,212576,58328.3,212585,58310.8,212589,58307.8,212590,58297.2,212593,58288.9,212597,58278.1,212605,58268.6,212616,58246,212650,58238.1,212670,58233.7,212682,58228.7,212688,58221.7,212693,58207.5,212700,58177.9,212711,58141.6,212724,58118,212736,58100,212748,58076,212768,58065.2,212782,58060.6,212788,58059,212795,58069.5,212829,58074.3,212848,58073.7,212865,58071.8,212874,58069.3,212880,58064.2,212886,58047.1,212909,58035,212922,58025.9,212928,58013.2,212932,58004.1,212932,57993.9,212930,57981.3,212927,57972.6,212929,57967,212934,57961.7,212942,57961.6,212952,57962.7,212960,57962.3,212967,57959.9,212973,57955.8,212982,57952.3,212990,57949.8,213000,57948.3,213011,57944,213042,57938.2,213051,57930.6,213058,57919,213063,57900.2,213066,57889.2,213071,57877.9,213077,57872.1,213085,57869.4,213090,57866.2,213104,57849.7,213168,57797.8,213191,57779.8,213198,57760.6,213207,57728.2,213221,57667.5,213248,57606,213274,57561.4,213274,57518.1,213274,57509,213274,57494.1,213274,57399.4,213274,57375,213274,57344.7,213274,57282.7,213272,57214.8,213270,57150.5,213269,57099.7,213246,57046.8,213222,57031.9,213217,57013.7,213215,56968.5,213214,56961.6,213215,56957.8,213219,56945.5,213239,56938.8,213247,56930.4,213252,56899.4,213265,56864.3,213276,56842.7,213285,56808.8,213294,56793.7,213298,56782.9,213303,56773.2,213310,56767.9,213316,56761.7,213327,56758.4,213333,56752.6,213342,56749.2,213348,56747.8,213355,56745.5,213370,56746.3,213379,56747.9,213388,56747.9,213397,56744.9,213400,56742.1,213401,56735.3,213402,56718.6,213403,56711.8,213404,56706.9,213405,56687.3,213413,56678.5,213417,56675.6,213420,56671.4,213422,56663.2,213423,56648.5,213424,56625.3,213421,56591.6,213417,56571.5,213416,56559,213419,56548.8,213424,56517.8,213453,56493,213475,56471.1,213490,56452.9,213504,56429.9,213521,56400.9,213536,56362.5,213548,56314.8,213563,56299.8,213564,56269.7,213559,56240.6,213550,56220.4,213545,56204.2,213540,56195.1,213541,56189.6,213543,56180.5,213549,56174.4,213556,56157.8,213578,56138,213594,56115.8,213605,56095,213619,56072.9,213630,56053.2,213636,56023.1,213644,55988,213647,55959.5,213642,55935.1,213635,55884,213613,55861.3,213600,55854.7,213595,55837,213584,55826.6,213575,55777.2,213544,55762.5,213540,55740.8,213523,55710,213499,55652.9,213493,55610.2,213480,55595.1,213463,55576.6,213391,55551.4,213346,55525.3,213311,55493.6,213263,55462.7,213227,55419.4,213194,55401.7,213181,55375.5,213162,55341.2,213138,55304.9,213116,55280.2,213104,55254.4,213091,55224.6,213079,55186.6,213066,55127.4,213047,55089,213038,55061.4,213033,55024.9,213026,55002.2,213016,54973.4,212999,54951.9,212982,54920.2,212971,54883.6,212952,54863.7,212944,54855.7,212941,54834.6,212927,54821,212921,54788.5,212905,54782,212902,54763.4,212891,54736.9,212869,54717.7,212856,54681.7,212838,54661.5,212819,54644.1,212806,54636.7,212805,54622,212803,54599.7,212805,54570,212810,54543.3,212812,54511.2,212811,54470.7,212807,54444,212799,54428,212779,54406.5,212752,54381.6,212731,54356.5,212720,54328.2,212708,54280.5,212697,54257.4,212693,54244.2,212695,54200.7,212701,54175,212699,54149.2,212692,54125.5,212688,54109.2,212688,54064.7,212684,54024.7,212687,53993.4,212688,53975.8,212686,53957,212682,53935,212676,53890,212673,53852.2,212679,53826.2,212684,53814.3,212686,53802.2,212690,53764.5,212700,53749.7,212711,53736.5,212723,53714.8,212756,53710.4,212758,53706,212758,53696.6,212754,53687.6,212751,53675.7,212744,53654.6,212736,53639.8,212731,53599.5,212719,53561.9,212710,53541.9,212707,53508.8,212706,53468.5,212707,53429.8,212712,53404.7,212714,53381.1,212715,53360.2,212712,53342.8,212705,53334.1,212693,53319.6,212679,53308.6,212674,53300.9,212675,53287.8,212675,53272.3,212680,53263.9,212680,53256.2,212673,53251.6,212664,53246.3,212658,53211.3,212610,53181.3,212574,53143.9,212530,53123,212506,53100.9,212483,53062.3,212456,53003.4,212416,52976.3,212402,52935,212386,52906.6,212378,52889.4,212373,52875.5,212366,52854.9,212353,52823.9,212330,52789.8,212312,52733.8,212282,52703,212265,52667.7,212243,52645.7,212228,52623.8,212214,52613.8,212207,52603.6,212203,52595,212202,52584.2,212200,52572.5,212197,52558.3,212191,52548,212184,52502.8,212140,52488,212127,52486,212125,52459,212101,52435.9,212082,52407.3,212068,52386.2,212054,52355.5,212040,52322.5,212025,52294.4,212012,52238.2,211987,52194.3,211972,52162.5,211968,52148.8,211967,52137.6,211966,52126.8,211964,52122.2,211958,52118.1,211945,52113.7,211912,52105.7,211887,52088.3,211843,52078.1,211813,52068.8,211788,52059.7,211768,52050.1,211755,52040.3,211744,52033.2,211736,52025.7,211731,51996.1,211710,51979.8,211699,51966.4,211691,51945.3,211681,51938.9,211680,51926,211676,51912.1,211673,51884.1,211668,51866.9,211667,51844.5,211667,51831.3,211669,51809.4,211672,51781.5,211675,51750.1,211680,51735.8,211683,51724.9,211684,51714.5,211684,51701.1,211682,51674.2,211675,51644,211668,51617.8,211660,51593.7,211656,51580.6,211654,51565.2,211653,51541.9,211654,51525.1,211653,51511,211652,51493.2,211648,51472.1,211641,51432.3,211627,51402.8,211619,51390.5,211616,51345.7,211606,51304.7,211595,51272,211587,51238.5,211582,51222.1,211580,51206.1,211581,51182.3,211588,51164.2,211596,51143.1,211606,51126.3,211620,51114,211630,51104.5,211639,51076.6,211665,51063,211678,51038.2,211695,51017.7,211708,51000.6,211713,50988.6,211714,50975.5,211711,50964.4,211704,50947.2,211689,50924.8,211678,50905.7,211672,50879.5,211668,50838.7,211672,50774.6,211679,50736.3,211689,50666.5,211707];

const TEXT = `
open L 105 4 | open L 230 4 | open R 205 5 | open R 262 5 | open R 300 6 | open R 402 7 | open L 451 4 | open R 560 9 | open R 844 4 | open R 890 22 | open R 922 12 | open L 940 24
open L 1192 4 | open L 1210 16 | open R 1068 5 | open R 1098 4 | open R 1147 12 | open R 1183 5 | open R 1290 8 | open R 1349 6
ruin L 47 66
bank L 68 102 0.8 | bush L 66 103 1.3 1.0 | row L 72 102 banana 9 3.5 1 | row L 70 103 broad 8 6 0.9 | frame L 75
thick L 109 226 | wall L 190 226 1.25 moss | one L 215 broad 4.5 1.9 | row L 120 226 teak 7 9 1.1
gate L 228 | thick L 236 275 | row L 240 274 banana 9 3 1
wall L 276 300 1.1 moss | bush L 276 330 1.6 0.8 | shed L 306 22 tiles | thick L 332 400 | bush L 400 424 1.5 0.9
shop L 515 11 tea | one L 507 pale 3 0.9 | one L 514 pale 2.8 0.85 | one L 522 pale 3 0.95 | wall L 498 530 0.7 moss 9 | shed L 538 6 blue | one L 551 broad 4 1.9 | pile L 557
bush R 52 69 2 0.9 | row R 70 111 rain 8 2.6 2.0 | thick R 72 150 5 | boards R 72 110 | row R 150 171 palm 6 4 1 | bush R 150 171 1.4 0.9 | one R 166 banana 2.5 1.2 | one R 169 banana 3.4 1.1
wall R 167 196 1.5 white | row R 172 194 banana 11 3.2 1.1 | wall R 196 224 1.3 moss | bush R 197 223 1.9 0.8 | wall R 226 242 1.6 slots | wall R 246 275 1.4 pink | row R 246 288 palm 9 6 1 | row R 250 288 areca 7 5 1
row R 276 289 banana 4 2.6 1.1 | nets R 300 | gravel R 302 | wall R 310 318 1.4 moss | row R 320 392 broad 9 7 1 | bush R 318 394 1.5 0.9 | row R 325 392 palm 14 8 1
wall R 406 420 1.7 beige | one R 408 gold 2.6 1.3 | row R 404 420 palm 7 5 1 | red R 412 472 5 | one R 446 broad 8 1.8 | wall R 436 470 0.9 moss 7 | row R 452 470 banana 5 8.5 1 | mast R 424
wall R 500 548 1.4 cream | wall R 566 582 1.4 cream | row R 592 660 rain 13 4 2.2 | row L 596 660 rain 15 5 2.0
bank R 826 843 1.4 | bush R 826 866 1.5 0.9 | poster R 829 | rail2 R 852 868 | works R 888
thick L 818 850 | wall L 850 870 1.4 slots | sign L 853 right | wall L 868 916 1.0 creep | row L 866 914 pepper 6 3.6 1 | row L 872 912 areca 9 5.5 1 | one L 889 gold 2 1.1 | one L 914 banana 2.4 1.1 | sign L 919 chevron
rail2 R 914 930 | shed R 925 9 blue | row R 932 1000 teak 6 4.5 1.15 | wall R 940 1000 0.8 moss 3
lot L 940 | one L 958 palm 3 1 | bank L 964 1040 1.5 | bush L 962 1042 1.6 1.0 | row L 966 1042 rubber 4.5 5 1.1 | row L 968 1040 rubber 4.5 9 1.1 | sign L 1026 zig
bank R 1000 1040 0.7 | row R 1000 1046 rubber 5 5 1.1 | hoard R 1038 4.2 2.6 | bank L 1044 1076 2.0 | bush L 1044 1076 2.2 0.9 | row L 1044 1076 rubber 5 6 1.1
hoard R 1056 2.6 3.2 green | wall R 1061 1066 1.7 grey | wall R 1071 1078 1.7 grey | wall R 1079 1096 1.9 moss | wall L 1078 1108 1.0 moss | wall L 1108 1122 1.0 blue | wall L 1122 1162 1.0 moss | row L 1080 1162 broad 6 5 1.1 | bush L 1080 1162 2.0 0.7
bank R 1101 1122 1.3 | bush R 1101 1122 1.6 1.0 | one R 1112 gold 2.4 1.2 | wall R 1158 1180 2.0 moss | bush R 1158 1180 2.6 0.9 | bank R 1187 1203 1.8 | shelter R 1194
row L 1166 1188 rain 11 2.6 1.7 | balus L 1186 1198 | rail L 1226 1262 | row L 1224 1330 broad 7 5 1.1 | sign L 1257 left | bush L 1266 1340 1.8 0.9
bank R 1228 1276 3.0 | row R 1228 1276 broad 6 5 1.1 | bush R 1230 1276 2.8 1.0 | red R 1284 1296 5 | later R 1303 1346 | thick L 1342 1400 | bank R 1353 1400 2.4 | thick R 1353 1400 3

open R 2561 14 | open L 2582 12 | open R 2676 6 | open L 2699 16 | open R 2794 5 | open L 2819 5 | open L 2868 12 | open L 2962 5
wall L 2502 2530 1.2 moss | bush L 2502 2532 1.7 0.9 | one L 2556 broad 5 1.7 | wall L 2540 2570 1.5 moss | bush L 2538 2570 1.9 1.0 | road L 2567 2.6 1.5 | poles L 2573 5
bank R 2502 2532 1.1 | bush R 2502 2534 1.8 0.9 | hoard R 2540 3 2.4 frame | hoard R 2545 2.6 2.4 frame | busstop R 2576 | wall R 2584 2606 2.4 moss | bush R 2584 2606 2.1 0.9 | bank R 2608 2640 1.9
blocks L 2588 | one L 2591 broad 7 1.1 | wall L 2598 2626 0.9 moss | row L 2598 2628 broad 8 3.6 1.2 | rail2 L 2629 2632 | hoard L 2644 9 0.9 red | shed L 2646 10 tin | one L 2665 rain 3.3 2.7
wall R 2642 2662 1.0 moss | wall R 2642 2660 1.0 moss 3.2 | row R 2636 2664 teak 7 8 1.3 | frame R 2667 | bank R 2681 2690 1.0 | hoard R 2693 2.4 1.4 yellow
shed R 2702 9 blue | one R 2708 gold 2 1 | red R 2726 2734 7 | one L 2747 almond 2.4 1.1 | kiosk L 2741 blue | tyres L 2750 | red L 2700 2815 2.4 | red R 2760 2850 2.2
shed R 2768 7 tin | hoard R 2796 3.6 2.2 yellow | tower R 2814 30 | flex R 2821 2844 | shed R 2850 6 tin | one R 2861 rain 4.6 2.3 | shed R 2867 5 blue | red L 2815 2850 3
wall R 2912 2946 2.1 yellow | row R 2912 2948 areca 6 4.2 1 | row R 2914 2948 palm 9 7 1 | kiosk L 2970 blue | kiosk L 2977 blue | one L 2956 broad 5 1.6 | row R 2952 2970 broad 6 4 1.4 | shed R 2974 5 tin
wall L 2984 3002 1.2 moss | row L 2984 3024 broad 8 4.2 1.7 | row R 2986 3026 rain 13 3.1 2.5 | shed R 3006 8 tin | wall R 3014 3032 0.8 moss 2.6
open R 3052 6 | open L 3261 4 | open L 3330 5 | open R 3404 5 | open R 3530 5 | open L 3628 4 | open L 3744 8 | open R 3715 5
bank L 3028 3060 1.9 | row L 3032 3044 banana 2.6 3.8 1.2 | row L 3046 3062 teak 5 4.5 1.3 | wall R 3036 3048 1.4 creep | temple R 3052 | wall R 3056 3066 1.4 creep | row R 3036 3066 broad 9 5 1.5
wall L 3064 3098 0.9 creep | row L 3066 3098 broad 8 4.2 1.6 | red R 3068 3090 5 | wall R 3092 3126 1.5 moss | row R 3092 3128 rain 12 4.2 1.8 | bank L 3104 3122 1.6 | poster L 3108 | bush L 3122 3160 1.9 0.8
bank L 3128 3160 2.3 | row L 3126 3160 broad 7 5.5 1.3 | pile L 3164 | shed L 3180 10 tin | wall R 3132 3152 1.3 pink | boards R 3130 3170 | row R 3134 3170 palm 9 5.5 1 | red L 3166 3200 5
hoard R 3212 4.6 1.6 yellow | red R 3196 3240 7 | bank L 3206 3256 1.1 | row L 3204 3258 broad 6 4.6 1.3 | bush L 3264 3286 1.5 1.0 | bank R 3256 3298 2.4 | row R 3256 3298 broad 8 6 1.2
rail2 L 3288 3294 | poles L 3322 2 | hoard L 3318 1.7 1.2 blue | wall R 3302 3348 2.0 moss | bush R 3302 3348 2.3 1.0 | row R 3302 3350 teak 4.5 4 1.4 | row R 3306 3350 broad 8 6.5 1.5
bank L 3340 3386 2.0 | row L 3340 3386 broad 7 4.5 1.1 | row L 3343 3386 teak 7 5 1.2 | bank R 3352 3374 2.0 | row R 3352 3376 broad 6 4.5 1.1 | wall R 3376 3388 1.0 grey
wall R 3390 3420 1.5 brown | one R 3396 gold 2.6 1.1 | one R 3412 gold 2.6 1.0 | row R 3394 3420 palm 8 5 1 | thick L 3388 3434 1.7 | wall L 3438 3504 1.2 old | bush L 3438 3504 2.2 0.7 | row L 3440 3504 banana 2.5 3.1 1.15
wall R 3428 3500 0.8 moss | row R 3426 3500 broad 6.5 4.6 1.3 | bush R 3428 3500 2.2 0.9 | row R 3430 3500 teak 8 7 1.3 | one R 3508 pale 1.8 1.7 | wall R 3510 3526 1.1 moss | bank L 3506 3530 0.8 | row L 3508 3530 palm 9 5 1 | one L 3518 banana 3 1.2
bank L 3533 3590 0.7 | row L 3534 3590 banana 2.3 3 1.2 | row L 3535 3590 banana 2.3 5.4 1.25 | row L 3536 3590 banana 2.3 7.8 1.2 | row L 3540 3590 palm 9 7 1 | bank R 3536 3588 1.8 | row R 3536 3588 rubber 4.6 4.6 1.15 | row R 3538 3588 teak 7 8 1.2 | bush R 3536 3588 2.4 0.8
wall L 3592 3624 0.9 old | wall L 3632 3652 1.0 pink | wall R 3592 3602 0.7 white 1.0 | wall R 3608 3650 1.4 moss | row R 3606 3650 banana 5 3.5 1.1 | one R 3626 broad 5 1.4
bank L 3656 3690 1.2 | bush L 3654 3738 1.7 0.9 | row L 3656 3738 palm 11 5.5 1 | bank R 3654 3680 1.5 | bush R 3654 3682 1.9 0.9 | row R 3696 3712 banana 4 4 1.1 | row R 3656 3680 broad 8 5 1.2
red L 3752 3792 6 | kiosk L 3784 pink | shed R 3752 6 tin | red R 3730 3790 4 | one R 3762 broad 4 1.8 | hoard R 3786 1.8 1.1 red
open L 3820 5 | open R 3842 9 | open L 3967 6 | open L 3995 5 | open R 4048 6 | open L 4207 5 | open R 4248 6 | open L 4284 5
rail2 L 3862 3880 | row L 3800 3840 palm 9 5 1 | red R 3834 3852 6 | wall R 3854 3872 1.5 grey | row L 3884 3902 banana 3 3.6 1.1 | wall L 3912 3928 1.6 grey | wall L 3930 3960 1.1 cream2
row R 3878 3974 rubber 4.5 3.8 1.15 | row R 3880 3974 rubber 4.5 8.3 1.15 | row R 3878 3974 rubber 4.5 12.8 1.15 | bush R 3878 3976 1.6 0.6 | row R 3986 4020 rubber 4.5 4 1.15 | row R 3986 4020 rubber 4.5 8.5 1.15 | bush R 3984 4022 1.6 0.6
wall L 3971 3992 1.5 slate | pine L 3975 4.6 8 | pine L 3983 5.4 10 | pine L 3990 4.6 7 | one L 3979 palm 7 0.8 | one L 3987 gold 2.5 0.8
thick L 4028 4100 2 | row L 4030 4100 teak 7 4.5 1.3 | picket R 4026 4064 1.3 | row R 4030 4064 areca 6 4.6 1 | one R 4058 broad 6 1.3 | one R 4038 palm 6 1
bank R 4068 4108 1.5 | bush R 4068 4170 1.8 0.9 | row R 4070 4170 broad 8 5 1.2 | wall R 4112 4168 1.1 moss | bank L 4104 4150 1.3 | bush L 4104 4184 1.8 0.9 | row L 4106 4184 rubber 5 5 1.1 | row R 4074 4170 palm 15 7 1
wall L 4186 4203 1.5 moss | poster L 4193 | bank R 4174 4206 3.0 | row R 4176 4206 broad 6 6 1.2 | hoard R 4200 2.6 2.4 frame | wall L 4212 4244 0.7 moss | wall L 4214 4244 0.8 moss 3.4 | row L 4214 4246 teak 6 5 1.2 | row L 4216 4246 banana 5 5.5 1.1
wall R 4210 4243 2.0 moss | bush R 4210 4243 2.3 0.9 | row R 4212 4243 banana 3.4 4.2 1.2 | row L 4252 4278 banana 2.8 3.6 1.05 | shed L 4272 5 tin | red L 4250 4300 3 | bank R 4254 4300 2.5 | row R 4254 4300 broad 7 5.5 1.5 | bush R 4254 4300 1.0 0.4
open R 4344 5 | open L 4396 5 | open L 4509 6 | open R 4626 6 | open L 4856 5 | wall L 4300 4352 0.8 moss 1.3 | frame L 4362 | one L 4360 broad 6 1.4 | wall R 4302 4340 0.9 moss | bush R 4302 4340 2.3 0.7 | shed R 4354 5 tiles | row R 4306 4370 palm 12 6 1
bank R 4364 4396 1.5 | row L 4370 4394 palm 8 5 1 | wall L 4406 4438 1.6 brown | red L 4402 4450 3 | row L 4408 4450 palm 7 5.5 1 | bank R 4402 4470 1.8 | row R 4402 4470 broad 7 4.2 1.25 | bush R 4402 4470 2.6 0.7
bush L 4452 4620 1.7 0.9 | bank L 4460 4500 1.3 | row L 4454 4620 rubber 6 5 1.1 | bank R 4474 4560 2.0 | bush R 4562 4620 1.7 0.9 | row R 4474 4620 broad 8 5.4 1.3 | row L 4520 4600 palm 16 7 1 | bank L 4520 4590 1.0
shed L 4636 6 tiles | wall R 4632 4662 1.9 sky | one R 4667 pale 3 1.7 | bank L 4664 4700 1.5 | row L 4662 4702 palm 5.5 4 1.15 | row R 4668 4702 cashew 6.5 2.4 1.4 | bush L 4664 4700 2.2 0.5
pyramid L 4729 | bank R 4706 4744 1.3 | bush R 4706 4830 1.8 0.8 | row R 4708 4830 broad 9 5 1.2 | poles R 4722 1 | bank L 4744 4786 1.2 | bush L 4744 4830 1.8 0.9 | row L 4746 4830 rubber 6 5 1.1 | wall R 4760 4826 1.0 moss
bank L 4834 4852 1.2 | bush L 4834 4908 1.8 1.0 | row L 4834 4908 palm 7 5 1 | row L 4837 4908 areca 7 4.4 1 | bank L 4862 4906 1.3 | row R 4832 4920 broad 8 5 1.4 | bush R 4848 4918 1.7 0.8
open R 4938 6 | open L 5006 5 | open L 5103 5 | open L 5152 5 | open L 5195 5 | open R 5274 6 | wall L 4914 4946 1.3 old | wall L 4950 4968 0.9 old | wall R 4924 4934 1.1 moss | wall R 4942 4954 1.1 moss
wall L 4974 5001 1.5 slots | bloom L 4980 | bloom L 4996 | one L 4986 broad 4 1.2 | row L 4974 5000 banana 7 4 1.1 | logs R 4984 | bush R 4958 5000 2.2 0.7 | one R 4994 pale 3.4 1.7
row L 5010 5100 rubber 4.4 3.2 1.2 | row L 5012 5100 teak 6 6.5 1.3 | bush L 5010 5100 1.5 0.6 | row R 5004 5112 teak 5 3.2 1.3 | row R 5006 5112 rubber 4.6 6.6 1.2 | bush R 5004 5112 1.5 0.7
bank L 5108 5130 0.9 | row L 5108 5148 teak 6 4 1.2 | poles L 5112 1 | wall R 5116 5150 1.6 panels | one R 5153 broad 3.4 1.8 | wall L 5158 5190 1.4 white | nets L 5176 | wall L 5200 5226 1.3 white | gravel L 5216 | hoard L 5222 3 1.7 blue
red L 5228 5250 4 | wall L 5254 5284 1.3 white | poles L 5248 2 | red R 5236 5300 2.6 | row R 5206 5234 pale 8 4 1.2 | wall R 5306 5330 1.2 grey | row R 5304 5334 palm 8 5 1 | row R 5336 5358 banana 3.4 3.4 1 | poles L 5300 1 | wall L 5286 5306 0.8 pink
open L 5371 8 | open R 5360 5 | open L 5686 6 | bush L 5378 5392 1.6 0.8 | wall L 5376 5394 1.3 grey | bloom R 5367 | poles R 5372 1 | bank L 5398 5430 1.6 | row L 5396 5430 teak 5 4.4 0.9 | row L 5399 5430 cashew 8 5 1 | row R 5378 5430 palm 7 4 1 | row R 5380 5430 banana 6 3 1.1
wall R 5434 5500 1.0 moss | bush R 5432 5544 1.8 0.8 | row R 5436 5544 broad 9 5 1.2 | bush L 5470 5544 1.7 0.8 | row L 5472 5544 palm 10 5 1 | bank L 5506 5544 1.0
sign L 5553 chevron | bush L 5548 5640 1.7 0.9 | row L 5550 5676 palm 9 4.6 1 | bush R 5548 5678 1.5 0.7 | row R 5550 5678 rubber 4.6 4.4 1.15 | row R 5552 5678 rubber 4.6 9 1.15 | bank L 5600 5640 1.2 | wall L 5646 5678 1.0 moss
wall L 5694 5718 1.5 moss | poles L 5690 1 | row L 5694 5768 rubber 5 4.6 1.2 | row L 5696 5768 teak 7 7.5 1.3 | kiosk L 5724 wood | wall R 5686 5706 0.9 moss | hoard R 5708 1.8 1.1 red | pine R 5717 6 9 | row R 5686 5764 palm 9 4.6 1 | bush R 5708 5780 1.7 0.8 | bush L 5730 5862 1.6 0.8
row L 5780 5860 palm 9 4.5 1 | wall R 5784 5808 1.9 creep | hoard R 5811 5 3 red | bank R 5814 5836 1.7 | row R 5838 5864 banana 2.5 3 1.2 | row R 5839 5864 banana 2.5 5.4 1.2 | row R 5784 5836 broad 8 5 1.3
open L 5959 6 | open R 6062 10 | open R 6099 13 | open L 6199 6 | wall L 5866 5900 1.4 pink | row L 5866 5930 palm 9 4.6 1 | hoard L 5906 5 3 pale | bush L 5902 5934 1.6 0.8 | row R 5868 5930 palm 12 5 1 | row R 5870 5930 banana 5 7.5 1.1 | bush R 5868 5936 1.5 0.5
ornate L 5938 5955 | steps L 5959 | ornate L 5963 5978 | sign R 5948 left | bush R 5938 5990 2.0 1.0 | row R 5940 5990 palm 9 4.5 1 | row R 5942 5976 banana 6 3.6 1.1
bank L 5981 5998 0.9 | sign L 5997 zig | one L 5988 gold 3.4 0.9 | one L 5993 almond 4 0.8 | thick R 6000 6042 2 | row R 6002 6042 palm 10 4.5 1 | hoard R 6046 1.6 1.2 yellow
bank L 6038 6056 0.9 | row L 6036 6058 banana 5 3.4 1.1 | row R 6050 6076 palm 6 5 1.1 | bush R 6068 6078 1.6 0.7 | wall L 6074 6100 1.5 white | row L 6076 6100 banana 6 3.2 1.1 | poles L 6098 1 | wall R 6074 6091 1.3 moss | hoard R 6088 1.3 0.8 pale
wall L 6102 6122 1.4 moss | row L 6103 6122 banana 4 3.2 1.1 | wall R 6107 6124 1.3 brown 2.8 | pipes R 6107 6124 | row R 6108 6124 palm 8 5.5 1 | wall R 6126 6137 0.9 pink | entry R 6141 | wall R 6145 6152 0.9 pink | kani R 6148 3.6 | wall R 6154 6168 1.5 moss
red L 6140 6180 7 | hoard L 6170 3.4 2.4 yellow | wall R 6172 6190 1.3 moss | wall L 6206 6238 2.1 cream2 | poster L 6212 | open R 6224 9 | hoard R 6232 3 2.2 red | hoard R 6240 3 2.2 blue | red R 6186 6234 4
open L 6250 9 | open R 6250 7 | open L 6365 9 | open L 6446 6 | open R 6488 3 | poles R 6246 1 | kiosk L 6257 wood | red L 6254 6262 3 | hoard R 6306 3.2 2 yellow | hoard R 6312 2.6 2 red | poles L 6318 2
kiosk R 6326 blue | cart R 6382 #d8342f | cart R 6388 #1e66b8 | cart R 6393 #e7b32a | one R 6398 palm 3.2 1 | red L 6448 6506 6 | hoard R 6444 2.4 2.6 yellow
name L 2901 1.5 2.3 2.2 0.62 ahead supplyco | name R 569 3.2 1.9 3.2 0.9 side pwd | name L 2845 1.9 2.3 2.2 0.6 ahead autos | name L 2508 1.6 1.7 1.7 0.55 ahead manathana | name L 5985 1.6 1.7 1.7 0.55 ahead kanichar
name L 2693 2 2.4 2.9 1.3 ahead mdr | name R 3020 1.3 1.5 2.6 0.7 side kulam
one L 6519 broad 5 2.1 | kiosk L 6513 wood | red L 6506 6536 7 | hoard R 6527 1.4 3 pale
open R 6547 8 | open L 6748 10 | open L 6832 6 | open L 6869 6 | open R 6768 9 | open L 6938 5 | open L 6980 8 | open R 7101 8 | open L 7137 9 | open L 7215 7 | open R 7215 6 | open R 7246 7 | open R 7297 13 | open R 7321 4 | open L 7456 7 | open L 7498 6 | open L 7574 5 | open L 7594 12 | open R 7694 8
row L 6524 6546 banana 2.4 3.4 1.05 | row L 6525 6546 banana 2.4 5.6 1.1 | one L 6534 palm 4 1 | wallz R 6530 6533.5 pipe 1.7 | shrine R 6537 3.6 2 | wallz R 6540 6542.5 pipe 1.7 | red L 6548 6602 4 | row L 6545 6550 banana 2.5 3 1.1 | red R 6552 6606 3 | poles R 6555 1 | tyres R 6558 | hoard R 6603 2 1.4 green | aboard L 6566 #f0ece0
thick L 6612 6690 2 | row L 6612 6692 cashew 7 4.6 1.3 | wall R 6612 6668 1.0 moss 1.9 | row R 6612 6740 cashew 8 5.5 1.3 | row R 6616 6740 palm 16 5 1 | bush R 6612 6668 2.5 0.9 | bloom R 6650 | bloom R 6656 | frond L 6628
booth L 6702 4.5 #6b4a30 #2f6fb0 | row L 6690 6698 banana 3 3 1.1 | red L 6694 6710 3 | bank L 6712 6738 1.2 | bank R 6672 6744 1.0 | row R 6674 6744 areca 4 5 1 | row R 6676 6744 rubber 5 7.5 1.15 | poster R 6690 | frond R 6684 | frond R 6716
red L 6738 6760 9 | poster L 6742 | bush L 6760 6798 1.8 1.0 | row L 6762 6798 cashew 6 4 1.2 | row L 6764 6798 palm 14 6 1 | poster L 6764 | scallop R 6750 6761 | bloom R 6762 | pave R 6763.5 6772.5 9 #a49684 | wall R 6773 6784 1.2 moss | sign R 6787 left | poles L 6786 1
hazard L 6799 | hazard R 6799 | hazard L 6815 | hazard R 6815 | rail L 6800 6814 | rail R 6800 6814 | thick R 6787 6798 2 | row R 6816 6862 broad 6 4.6 1.5 | bush R 6816 6862 2.2 0.8 | row R 6818 6860 rain 14 6 1.5 | row L 6816 6828 palm 6 5 1 | bush L 6816 6828 1.7 0.9
hoard L 6845 7 2.8 yellow | wall L 6837 6851 0.9 grey | wall L 6852 6865 1.9 moss 2.0 | hoard L 6857 1.2 1.6 green | hoard L 6861 1.2 1.6 red | row L 6840 6865 palm 12 7 1 | log R 6862 | shed R 6871 13 tin | tarp R 6886 12 | shop R 6900 9 | row R 6864 6906 rain 9 2.2 1.5 | red R 6864 6910 4
red L 6874 6912 5 | wall L 6880 6906 0.5 moss 6.5 | hoop L 6908 | poles L 6912 1 | poster L 6910 | row L 6882 6930 banana 8 9 1 | row L 6914 6934 palm 7 5 1 | bush L 6913 6930 1.7 0.8 | wall L 6931 6935 1.7 pink | wall L 6941 6945 1.7 pink | bank L 6946 6966 1.4 | row L 6946 6966 banana 5 4.5 1.1 | row L 6948 6966 palm 8 5.5 1
bank R 6912 6960 0.9 | bush R 6912 6964 1.8 0.9 | row R 6914 6964 broad 9 5 1.2 | bank L 6967 6976 1.1 | nursery L 6972 | bank L 6985 7020 1.2 | row L 6998 7020 banana 6 5 1 | bush L 6999 7020 1.9 0.8 | wallz L 7022 7034 grey | bloom L 7030 | bank L 7036 7118 1.0 | bush L 7036 7120 2 0.9 | row L 7038 7120 palm 12 6 1 | row L 7040 7120 broad 9 6.5 1.2
bush R 6966 7006 1.9 1.0 | wall R 6968 7006 1.5 old 2.6 | kani R 6992 4 | row R 6968 7006 palm 12 5.5 1 | wall R 7008 7070 1.0 brown | row R 7010 7070 banana 4.5 3.4 1.1 | row R 7012 7070 pepper 7 4.6 1 | row R 7014 7070 palm 14 6 1 | wallz R 7072 7097 diamond | wallz R 7105 7121 diamond | pave R 7097 7105 7 #a89888 | row R 7074 7120 palm 9 5 1 | row R 7076 7096 banana 9 4 1
wallz L 7123 7132 wavy | wallz L 7142 7152 wavy | row L 7126 7152 palm 5 4.5 1 | wallz L 7153 7190 slabs | bush L 7154 7190 2.3 0.8 | row L 7154 7190 banana 4 3.6 1.1 | row L 7158 7190 palm 10 6 1 | red L 7192 7211 9 | sawmill L 7202 | poster L 7193 | poster L 7220
wallz R 7123 7150 hedge | bush R 7123 7150 2.5 0.9 | row R 7124 7150 palm 8 5 1 | tin R 7151 7156 1.6 #8a5a42 | timber R 7160 7206 2 | red R 7158 7211 5 | row R 7162 7200 broad 10 8 1.1 | log R 7208 | store R 7229 14 | red R 7219 7240 3 | aboard R 7237 #d94a8a | row R 7250 7262 palm 5 4 1 | bush R 7251 7263 2.6 0.7
wallz L 7221 7235 wavyblue | row L 7221 7240 pepper 6 4 1.2 | row L 7222 7252 broad 9 5 1.5 | bank L 7237 7253 0.8 | row L 7238 7253 teak 4 4 1.3 | wallz L 7255 7270 maroon | red L 7273 7290 3.5 | poles L 7272 1 | bank L 7290 7345 1.3 | row L 7291 7345 palm 5.5 4.5 1.05 | bush L 7291 7345 2 0.8 | row L 7294 7345 broad 10 7 1.2
wallz R 7264 7289 mar | row R 7266 7288 broad 6 4 1.3 | elephant R 7297 | pave R 7289 7305 9 #cfc8b8 2.2 | mould R 7305 7318 | wallz R 7323 7337 tile | pave R 7284 7340 1.5 #8c8c88 0.4 | hoard R 7342 1 1.2 pale
bush R 7346 7440 1.9 0.9 | row R 7342 7352 areca 1.6 3 1.15 | row R 7346 7410 palm 13 5 1 | shed R 7368 5 tin | row R 7374 7410 banana 4 6 1.1 | bank R 7386 7412 0.7 | log R 7384 | frond R 7392 | sign R 7417 zig | wall R 7422 7436 0.9 moss | sticks R 7438 7452 | row R 7438 7452 banana 4 4 1.2 | row R 7438 7452 teak 4 3.4 1.2
bush L 7346 7415 1.9 1 | iron L 7350 7366 | row L 7346 7370 palm 9 5 1 | row L 7360 7380 banana 4 4 1.1 | poles L 7366 1 | bank L 7374 7412 1.0 | row L 7374 7412 broad 7 5 1.4 | frond L 7372 | frond L 7402 | tin L 7416 7426 1.6 | row L 7428 7450 teak 4.5 5 1.3 | row L 7430 7450 palm 6 6.5 1 | frond L 7436
wall L 7461 7468 1.1 creep | bank L 7469 7492 0.7 | row L 7462 7492 banana 5 5 1 | row L 7464 7494 palm 7 6 1 | wallz L 7503 7545 slabs | row L 7504 7545 banana 6 3.8 1.1 | row L 7506 7546 broad 8 5.5 1.3 | wallz L 7549 7571 panel | wallz L 7577 7586 panel | mast L 7552 rust | row L 7550 7584 banana 4 4.4 1.1 | row L 7552 7586 palm 8 5.5 1
wall R 7457 7466 1.5 moss 2.4 | aboard R 7468 #c98a3a | bank R 7470 7479 0.8 | row R 7470 7500 rain 8 4.6 1.4 | bench R 7482 | kiosk R 7488 wood | coils R 7506 | hoard R 7511 0.7 2.6 yellow | row R 7500 7512 broad 6 6 1.4 | bank R 7514 7548 0.9 | row R 7515 7548 rubber 4.6 4 1.15 | row R 7517 7548 rubber 4.6 8 1.15 | hoard R 7538 2.6 2.4 blue | wall R 7552 7567 1.4 grey | frame R 7558 | one R 7571 palm 3 1 | aboard R 7577 #7a5a2a | red R 7570 7594 5
timber R 7596 7611 3 2.4 | shed R 7619 9 tin | bench R 7620 | red R 7594 7652 5 | red L 7602 7665 4 | poles L 7605 2 | hoard L 7609 1.4 1.8 pale | timber R 7646 7657 3 3 | one R 7661 rain 5 2.3 | digger R 7663 #d8861c 9 | booth L 7675 3 #a83226 #8a2a20 | stay L 7655 | red L 7640 7666 5
row L 7682 7700 banana 2.6 3.2 1.25 | row L 7683 7700 banana 2.6 5.8 1.2 | bush L 7680 7790 1.6 0.8 | row L 7702 7806 rubber 4.6 3.4 1.2 | row L 7704 7806 rubber 4.6 7.6 1.2 | sign L 7717 chevron | wallz R 7680 7689 stone | wallz R 7699 7711 hedge | wallz R 7712 7743 arches | row R 7712 7743 banana 6 4 1.1 | row R 7714 7744 palm 10 5 1 | pave R 7689.5 7698.5 8 #b07a60 | poles L 7696 1
open R 7813 6 | open L 7815 6 | bush R 7746 7808 1.7 0.9 | row R 7748 7808 palm 9 5 1 | row R 7750 7808 banana 7 4 1.1 | bush L 7792 7808 1.7 0.9 | bank L 7821 7868 1.3 | bush L 7820 7870 1.9 1 | row L 7822 7870 broad 7 5 1.4 | stay L 7856 | bush R 7820 7846 1.8 0.9 | row R 7822 7846 broad 8 5 1.1 | bank R 7860 7880 0.6 | row R 7858 7890 teak 5 4 1.1 | row R 7862 7890 palm 9 6 1
field R 7890 7946 16 | one R 7905 pale 5 1 | one R 7916 broad 9 0.8 | bush R 7894 7940 2.2 0.35 | thick L 7872 7960 2.2 | row L 7874 7960 palm 10 4 1 | thick R 7950 8004 2 | row R 7952 8004 rain 11 5 1.4 | bank L 7962 8030 2.2 | bush L 7962 8030 3.4 0.8 | row L 7990 8030 broad 11 6 1.2
open R 8033 5 | open R 8051 6 | open L 8215 7 | open R 8269 5 | open R 8424 5 | open R 8475 12 | open L 8576 6 | open R 8590 4 | open R 8649 4 | open R 8672 5 | open L 8738 7 | open L 8772 5 | open R 8832 6 | open R 8846 4 | open L 8844 5
wallz R 8007 8030 blue | row R 8009 8030 broad 8 5 1.2 | wall R 8036 8040 0.9 pink | row R 8036 8041 broad 7 4 1.3 | bank L 8032 8044 1.2 | wallz L 8046 8110 pipe | row L 8048 8110 palm 9 3.6 1.05 | row L 8050 8112 broad 8 5 1.3 | hoard L 8112 1.3 1.6 pale | wallz R 8041 8048 stone | wallz R 8054 8063 stone | pave R 8048.5 8053.5 7 #b0705a
garden R 8073 8080 4 | grotto R 8077 9 | pave R 8081 8112 15 #a86a58 0.4 | flagmast R 8086 8 | stonecross R 8084 12.5 | pots R 8083 8108 3.2 4.2 | name R 8108 2.2 1.1 2.8 0.75 side antony
thick R 8114 8180 2.2 | row R 8116 8180 teak 5 3.6 1.3 | row R 8118 8180 rain 13 5 1.5 | tin R 8126 8129 0.3 | cottage R 8197 15 #8f5f40 | flex L 8112 8117 | red L 8119 8156 9 | stay L 8124 | poles L 8124 1 | hoard L 8127 1 1.8 red | wall L 8157 8173 0.7 moss 2.6 | bush L 8157 8175 3.2 0.6 | hoard L 8167 1.6 1 yellow | hoard L 8172 1.2 1.6 blue | bank L 8174 8181 1 | red L 8181 8200 4 | pave L 8128 8156 6 #b58468 2.5
bush L 8201 8211 1.7 0.9 | sign L 8222 chevron | row L 8220 8256 broad 7 5 1.4 | bush L 8219 8258 1.8 0.9 | frame L 8254 | wall L 8258 8262 1.1 moss | bank L 8264 8290 1.1 | row L 8266 8290 broad 9 5 1.2 | thick R 8208 8250 2 | row R 8208 8250 palm 8 4 1 | row R 8210 8250 banana 6 3.4 1.2 | poles R 8258 1 | row R 8252 8260 banana 3.5 4 1.1 | wall R 8262 8267 0.9 grey 2.4 | wall R 8272 8279 0.9 grey 2.4 | row R 8262 8280 teak 6 5 1.2 | heap R 8280 8287 1.0 | tin R 8288 8291 1.8 #9aa4a8 | kani R 8293 3.4 | red R 8286 8322 4 | tyres R 8307
bank L 8291 8322 1.3 | bush L 8291 8334 1.9 1 | row L 8300 8334 broad 9 5.5 1.2 | wallz L 8336 8352 vents | bush L 8337 8352 2.4 0.7 | row L 8337 8352 broad 6 5 1.2 | wall R 8326 8360 1.3 moss | kani R 8346 3 | row R 8328 8362 broad 6 4.4 1.3 | row R 8330 8362 palm 10 5.5 1 | red L 8354 8446 3.5 | red R 8362 8467 3.5 | poles L 8362 1 | log L 8385 | wall L 8379 8382 0.9 grey | aboard R 8392 #2f5fa8 | aboard L 8404 #b8342a | poles L 8420 1
red L 8448 8472 12 | pile L 8450 | milestone L 8453 | hoard L 8459 1.2 2 red | one L 8456 broad 9 1.5 | heap L 8473 8487 0.7 tape | net L 8471 8486 2.4 3 | aboard R 8452 #e0b020 | dead R 8488 4 8 | red R 8482 8562 3.5 | red L 8488 8530 4 | pave L 8492 8528 3 #b07a60 1.6 | poles L 8492 1 | shed L 8538 7 tin | red L 8530 8546 5 | poles L 8530 1
net L 8547 8572 2 5 | heap L 8547 8571 1.1 tape | row R 8530 8538 banana 3 4 1.1 | bush R 8529 8538 2 0.9 | one L 8559 palm 2.4 1 | stay L 8572 | poles L 8572 2 | hoard L 8570 3.4 1.8 blue | red L 8580 8598 11 | bank L 8582 8588 0.5 | hoard L 8594 1.6 3.4 red | poles L 8597 1 | pave L 8598 8650 3.2 #b57a58 1.4 | hoard R 8585 1 1.4 frame | red R 8562 8636 3.5 | aboard L 8618 #b8342a | poles L 8626 1
wall R 8637 8646 0.8 moss 2 | wall R 8653 8668 1.0 moss 2 | field R 8636 8660 9 | row R 8640 8690 palm 6 6 1 | row R 8652 8690 banana 5 5 1.1 | bush R 8655 8690 2.5 0.9 | bush L 8652 8687 1.9 1 | row L 8652 8687 broad 8 5 1.4 | poles L 8660 1 | wall L 8688 8710 1.3 moss | bush L 8688 8710 2.3 0.7 | bloom L 8713 | bloom L 8717 | row L 8704 8720 broad 8 5 1.1
wallz L 8719 8734 school 2.4 | school L 8738 | schoolhouse L 8741 34 | wallz L 8743 8766 school 2.4 | pave L 8734.5 8742 16 #b57862 0.4 | row L 8749 8766 palm 7 5 1 | row L 8746 8766 broad 8 6 1.1 | bush L 8767 8769 2 1 | wallz L 8776 8795 orange | row L 8777 8795 palm 8 5 1 | sign L 8790 zig | poles L 8797 2
wall R 8690 8697 1 grey | row R 8688 8698 palm 5 3.6 1 | red R 8696 8712 3 | thick R 8714 8748 2 | row R 8714 8750 teak 5 3.6 1.2 | row R 8716 8748 banana 7 3 1.1 | row R 8760 8788 broad 7 4 1.5 | bush R 8762 8774 2 0.8 | red R 8774 8819 3 | red L 8797 8842 3 | aboard L 8806 #b8342a | one L 8813 broad 3.4 1.2 | hoard R 8789 2.2 1.1 blue
row L 8848 8880 teak 5 3.4 1.4 | row L 8850 8880 rain 12 5 1.5 | bush L 8848 8880 2 0.9 | poles L 8850 1 | wallz R 8820 8828 planter 1.5 | wallz R 8836 8843 planter 1.5 | pave R 8820 8852 47 #b88a78 0.3 | name R 8839.5 2.6 1.0 3.2 0.9 side joseph | holy R 8823 11 | red R 8854 8880 3
wallz L 8882 8914 wavyblue | row L 8884 8950 palm 8 4.4 1 | row L 8884 8960 teak 6 6 1.3 | bush L 8915 8995 1.8 0.9 | frame L 8967 | row L 8960 8996 broad 7 5 1.4 | poles L 8952 1 | thick R 8881 8916 2 | row R 8882 8916 rain 9 4.6 1.5 | red R 8918 8948 12 | heap R 8928 8935 0.4 | pave R 8950 8969 3.5 #b58a70 1 | row R 8972 8988 rain 7 4 1.6 | thick R 8974 8990 2
bank R 8996 9060 1.9 | row R 8996 9078 rain 8 4.6 1.5 | bush R 8998 9078 2.6 0.8 | poles R 9002 1 | open L 9030 6 | wallz L 9004 9026.5 rail | wallz L 9033.5 9048 rail | pave L 9027 9033 6 #d8d4c8 | row L 9006 9046 broad 9 5 0.9 | bush L 9006 9046 3 0.6
open R 9123 5 | open R 9292 9 | open L 9284 6 | open L 9369 5 | open R 9392 10 | open R 9444 5 | open L 9500 14 | open R 9500 14 | open R 9635 14 | open R 9101 2.6 | tyres L 9082 | aboard L 9091 #f0f0e8 | red L 9050 9130 5 | wall L 9122 9130 1.2 old 5 | red R 9078 9086 3 | sign R 9083 right | wallz R 9086 9099.7 louvre 2.3 | wallz R 9102.3 9120 louvre 2.3 | steps R 9101 | pave R 9084 9121 1.9 #b08a70 0.3 | column R 9117 4.4 7.5 | name R 9092 4 3.3 3 1.1 side hotel
net R 9131 9181 2.3 2.2 | skeleton R 9137 9176 7 20 | bush R 9127 9131 2.4 1 | flex R 9183 9191 | one R 9193 teak 2.6 0.8 | red R 9182 9300 3.5 | grill R 9209 13 traders | net R 9218 9235 2.3 4.6 | booth R 9222.5 2.4 #5a4a3c #4a3a30 | cart R 9229 #2456a8 | red R 9238 9254 14 | hoard R 9243 1.2 1.7 red | truss R 9282 8 #e0a81c 51244 211563 10 -32
red L 9130 9300 3.5 | aboard L 9166 #f0f0e8 | hoard L 9218 2.6 1.1 green | one L 9246 palm 2.2 1 | one L 9249 palm 2.8 1 | sign L 9263 right | one L 9291 broad 6 2.2 | name L 9280 3 2.1 1.9 0.7 ahead police | poles L 9156 1 | poles L 9205 1 | poles L 9296 2 | heap L 9297 9303 0.5
wall R 9299 9322 1.7 moss 2.2 | hoard R 9307 1.3 1.6 blue | wall R 9325 9338 0.9 moss 2.6 | steps R 9330 | one R 9324 teak 2.6 0.8 | tarp R 9345 10 | cottage R 9356 8 #8a3230 tin | red R 9300 9374 3.5 | red L 9300 9400 3 | name L 9377 1.7 2.2 1.8 0.8 ahead kottiyoor | wall R 9382 9386 1.4 brown | poles L 9352 1 | shrine R 9412 5.4 4
net L 9400 9417 2.2 3 | red L 9396 9424 3 | pave L 9424 9446 3.4 #c9b49a 1.4 | pave L 9451 9474 6 #7f888e 1.2 | red R 9416 9492 3 | poles L 9449 1 | poles L 9476 1 | spire R 9478 4 | red L 9474 9494 3
red L 9508 9592 2.6 | red R 9508 9606 2.6 | market R 9520 51038.5 211637.3 51021 211630.2 3.2 -1 | toilets R 9530 50981 211596.5 18 9 toilets | poles L 9530 1 | poles L 9566 1 | aboard L 9583 #7a2a5a | aboard L 9596 #b8242a | pave L 9592 9648 6 #b09a84 1.2 | pots L 9594 9602 4 4 | mast L 9606 | bank R 9611 9624 1.2 | bush R 9608 9626 1.9 1 | row R 9610 9626 broad 6 5 1.3 | dead R 9617 4.5 9 | frame R 9626 | poles L 9640 1
stay L 9652 | wall L 9663 9676 1.0 old | pave L 9678 9702 4 #b89a80 1 | red L 9704 9732 6 | name L 9707 2.6 2.3 3.2 0.8 ahead hospital | tractor L 9714 4.5 | poles L 9733 2 | red L 9748 9776 3 | row L 9778 9850 broad 7 5 1.6 | bush L 9778 9850 1.8 0.9 | hoard L 9783 1.2 2 pale | row L 9780 9850 palm 16 4 1
bush R 9668 9690 2 1 | row R 9668 9690 broad 6 5 1.4 | bank R 9692 9745 2.3 | row R 9692 9745 broad 6 5.5 1.5 | row R 9694 9745 palm 11 6.5 1 | wall R 9748 9754 1.7 grey | open R 9757 5 | wall R 9760 9778 1.5 grey | red R 9784 9846 12 | pile R 9800 | pile R 9812 | pile R 9826 | poles R 9796 1 | bush R 9784 9846 1.5 0.6
`;
export const ROAD = TEXT.trim().split(/[\n|]+/).map((l) => l.trim()).filter(Boolean).map((l) => { const [k, side, a, ...r] = l.split(/\s+/); return { k, side, a: +a, r: r.map((v) => (Number.isNaN(+v) ? v : +v)) }; });
// without lines at its edges; with an unbroken one down the middle; without a kerb or a footpath, and no more houses than the map has (from, to)
export const BARE = [[20, 1400], [2500, 2650], [3530, 3900], [4240, 4600], [5930, 6100], [6500, 6600], [6880, 7672], [7790, 8175], [8345, 8395], [8690, 8775], [8850, 9690]], SOLID = [[185, 260], [820, 960], [1040, 1342], [2660, 2860], [2876, 3525], [3905, 4235], [5290, 5925], [6600, 6880], [7672, 7790], [8175, 8345], [8395, 8690], [8775, 8850], [9690, 9900]], COUNTRY = [[10, 1400], [2500, 6262], [6505, 9900]], EMPTY = [[10, 1400], [2500, 9850]];
// the map's houses along it: x, z, floors. The others near it are homes of two floors at the most
export const HOMES = [[58766, 212216, 2, 0, 0xf2f0ea], [58740, 212235, 1, 1], [58715, 212249, 2, 0, 0xf0e2a8], [58694, 212270, 2, 0, 0xe6e7e8], [58673, 212311, 2, 0, 0xf2f2ee], [58677, 212360, 1, 1, 0xd8a850], [58624, 212434, 2, 0, 0xefe4c4], [58517, 212495, 1, 0, 0xefe3c0], [58905, 212210, 1, 1], [58920, 212206, 1, 1],
  [56979, 213195, 1], [56885, 213254, 1], [56587, 213400, 1, 1, 0xe3a9a6], [56369, 213524, 1], [55719, 213488, 2, 1, 0xf2f2ee], [55872, 213569, 2], [55562, 213403, 1, 1, 0xc98a80], [55529, 213333, 1, 1, 0x9a5a42], [55518, 213319, 1, 1, 0xa0624a], [55510, 213303, 1, 1, 0x9a5a42], [55108, 213029, 1, 1, 0x6a4632], [55031, 213037, 1], [55025, 213000, 2, 0, 0x5fb8b0], [54862, 212916, 1, 1], [54849, 212906, 1, 1], [54785, 212925, 2, 0, 0xf4f4f0], [54762, 212908, 2, 0, 0xf4f4f0], [54743, 212896, 2, 0, 0xf4f4f0],
  [54715, 212874, 1, 1, 0xf2f0ea], [54670, 212844, 2, 0, 0xf2f2ee], [54655, 212839, 1, 0], [53997, 212703, 2, 0, 0xf4f4f0], [53909, 212656, 1, 1],
  [53348, 212724, 2, 0, 0xf2f2ee], [53348, 212680, 2, 0, 0xf4f4f0], [53212, 212667, 2, 0, 0xf2f2ee], [53195, 212615, 1, 1, 0xe6d9b8], [53174, 212615, 2, 1, 0xefe3c0], [53210, 212575, 1, 1, 0xcfc2a8], [53146, 212546, 1, 1, 0xefece2], [53129, 212541, 1, 1], [53128, 212487, 1, 1], [53099, 212463, 1, 1, 0xf0ece0], [53095, 212445, 2, 0, 0xf2f0ea], [53049, 212486, 2, 1, 0xf0eee6], [53069, 212425, 1, 1], [53030, 212407, 1, 1, 0xf4f4f0], [52989, 212417, 1, 1], [52973, 212384, 1, 1],
  [52926, 212361, 2, 1, 0x7a3a2c], [52941, 212359, 2, 1, 0x7a3a2c], [52938, 212371, 1, 1, 0x8a4434], [52916, 212403, 1, 1, 0xe9e6da], [52901, 212360, 1, 0, 0xf2e6e0], [52764, 212331, 2, 1, 0xe0a8a0], [52763, 212275, 2, 1, 0xf0e0da], [52747, 212252, 2, 1, 0xf2dcd6], [52592, 212181, 2, 0, 0xf2f2ee], [52576, 212167, 2, 0, 0xd9d4c8], [52465, 212087, 1, 1, 0xefece0], [52392, 212014, 1, 0, 0xf2f0ea], [52315, 212038, 1, 1, 0xc9c4b8], [52316, 212000, 2, 1, 0xf0d8cc], [52298, 211988, 2, 1, 0xf2f2ee], [52282, 211977, 2, 1, 0xf0d9d4],
  [52108, 211965, 1, 1, 0xa88a6a], [52100, 211903, 1, 1, 0xd9a8a0], [52078, 211850, 1, 1], [51820, 211682, 1, 1, 0xe6c8c0], [51747, 211706, 2, 1, 0xd8862f], [51732, 211707, 2, 1, 0xe09a38], [51470, 211670, 2, 1, 0xefe6d0], [51208, 211560, 2, 0, 0xd8d2c4], [51219, 211559, 2, 0, 0xd8d2c4]];
// its shop houses: the middle (x z), floors, roof (t tiles, i tin over the terrace, - flat), what hangs over the footpath (i tin, t tiles, g green cloth, - nothing), colour, what stands outside (places/Bazaar.js)
export const SHOPS = `56992 213230 1 i - 9a9890
56973 213229 1 i i a39a8c
56943 213264 2 i - 8f8c86
56938 213230 1 i i b0604a
56908 213244 2 i - 9b968c
56912 213281 1 i i b5ac9c r
56870 213287 1 t i 8a3a2e s
56850 213265 2 t - d9c79c
56828 213300 1 - t 8a2f2c c
56816 213278 1 t i c9bfa8
56800 213283 2 t - 9a5638
56792 213311 1 i i 2f5f9a r
56784 213289 2 t t c9683a c
56781 213317 1 t i 8a3a2e s
56773 213328 1 t i 7e3530 c
56765 213339 1 t i 8a3a2e b
56759 213312 1 i i cfc4ae c
56745 213333 1 i i d8c24a sb
56756 213356 1 t i 9a4034 s
56757 213367 2 t i a8583c d
56757 213384 2 t t d8cf6a s
56740 213409 1 t t 8a2f2c s
56725 213412 2 t - 8a2f2c d
56732 213387 2 i i d9cdb4 bcp
56720 213390 1 i i cfc8ba p
56708 213421 1 i i 3f8a4c s
56430 213505 2 - i e0d9c8 r
56013 213632 1 i i d9cba4 sc
55963 213629 1 i i b8b0a2 c
55942 213652 1 i i d98a94 cs
55937 213622 1 i i a79f92 c
55859 213612 1 i i 9a8f7c
55213 213096 1 - i 8a3a2e s
54785 212886 2 - i c9bfa8 c
54754 212856 1 t i cdb99a s
54736 212848 1 i i b9ab94 r
54710 212839 1 i i c4b49a c
54034 212701 2 i i 6a6660 c
53916 212688 2 t - c98f3e
53895 212692 1 - i d8c24a cr
53848 212696 1 - i 2f6fa6 d
53793 212679 2 - i f0efe8 c
53776 212681 2 i g efe3c4 c
53790 212701 1 - i e9e2d2 d
53778 212707 2 - i f0c23a d
53763 212714 2 i i a8452e s
53710 212724 2 i i d98a94 c
53737 212746 2 i g 6a625a cp
53712 212771 2 - i e8dcc0 c
53698 212764 2 - i cfe0d0 p
53675 212761 2 i i e9dfc2 s
53678 212730 1 i i 8f8c86 r
53659 212756 1 i i 3f8a4c rp
53660 212720 2 i i e8e0cc s
53644 212748 1 i i e0d6c0 c
53637 212720 1 i i b8b0a2 b
53620 212743 3 i i f4f3ee d
53627 212710 1 i i c9bfa8 b
53612 212707 2 i i d6cdb8 c
53600 212738 2 - i b23a34 d
53594 212705 2 - i b8322a bc
53580 212705 1 - i c2392e cb
53566 212699 1 i i 6f7478 b
53532 212720 2 i g ecb844 c
53520 212715 1 t g d8c070 c
53498 212715 1 t i b8ac98 s
53528 212693 1 i i 8a3f2c s
53512 212686 1 t i 7e3a28
53491 212692 1 t i 8a3f2c r
52940 212397 1 i i 7a2a26
52704 212243 1 t i 9a4a44
52693 212235 1 - i 8a8880 spc
52641 212244 2 - i f0eee6 c
52627 212234 2 - i c9b896 s
52614 212223 2 - i d8c49a c
52639 212209 2 i i e0d2b0 r
52187 211995 2 i - f0eee6
52153 211982 2 i i c9ccc4 c
52116 211881 2 i i d8d4c6 r
52110 211868 2 t i d9c79c c
52070 211824 2 i i b8b4aa r
52088 211804 2 i i d88a30 c
52083 211791 1 i i 5a4a3e c
52059 211795 2 i i 3f8a6a s
52050 211785 2 i i 4f9a78
52070 211769 1 i i 6a5a4a r
52047 211772 1 i i 3f6fa8 r
52065 211756 3 - i d87aa8
52062 211747 1 t i a06a4a
52039 211760 1 i i c4b49a c
52047 211736 1 i i 9a6a4a bsc
52015 211738 1 t - e0b080
52014 211705 1 i i b8322a r
51995 211729 2 i i a8b466 s
51981 211719 2 i i c9bfa8 c
51989 211693 2 i i 7a6a5a r
51973 211682 2 i i f0efe8
51958 211675 1 i i 8a8478 sbp
51942 211666 2 i i c8a878 c
51930 211704 1 i - 8a5a48
51917 211661 2 i i ecc04a p
51904 211688 2 i i e6b04a c
51903 211655 2 i g e9e6dc
51878 211682 2 i i 6a8a78 r
51883 211649 1 i i 2f6fa6 r
51859 211684 2 i i e6ddb8
51812 211655 2 i i 2f5fa0 s
51724 211671 1 i i 5a5048 r
51713 211701 1 i g 7a5a44 c
51709 211671 3 - i c9c8c2 r
51685 211691 2 t t d08aa0 c
51660 211645 2 - i e6dcc0 r
52078 211850 2 i i 8c7c6a c
51219 211559 1 i i b03028 c
51562 211641 2 - - 8a8c90 c
51435 211640 2 - i 3f7ab8 r
51423 211635 1 i i b8322a
51430 211589 4 - - 6a4a44
51379 211628 3 i i e4e0d4 c
51363 211623 3 i i e8e4d8 c
51343 211618 1 t i b0a08a s
51329 211613 1 i i e0dccf
51316 211614 2 i i e8e4d8 c
51336 211592 1 i i 7a2430 s
51290 211609 2 - i e8a81c c
51270 211601 2 i i 4a4e54 cp
51270 211574 2 i i a8c8cc bc
51261 211573 2 i i c8a040
51251 211572 2 i - b8283a b
51293 211567 1 i - c9a090
51220 211591 2 - - a02c34
51198 211596 3 i i b8b0b8 c
51175 211601 1 i - 9a3a30 c
51153 211587 2 t i ece6dc bp
51154 211614 3 i i e0b248 c
51135 211592 2 i i f0ece6 c
51116 211595 2 t i a89a98 s
51140 211626 1 i - 9a8a78
51123 211641 3 - - e9eaec c
51112 211614 2 i i e0b0c0 b
51098 211612 2 i i c9a8b0 s
51101 211623 2 i i 8a7a70 c
51108 211650 1 i i 3f5a68 s
51110 211661 2 - - e6e6e0
51103 211667 2 - - dcdcd6
51081 211646 2 i i ecebe6 c
51091 211677 2 i - 2f4a78 c
51078 211678 2 - - 3f4246 c
51086 211689 2 - i e8702a c
51072 211705 2 i i c9bfa8 c
51040 211713 3 i - ecb83a c
51032 211672 2 i i 9a9690 sc
51048 211648 2 i g c0763f bc
51020 211640 2 i i e2e4d2 cb
51060 211630 3 i i 4c464c c
51036 211613 2 i i d4d6d6 c
51054 211612 3 i i e4e6ea c
51066 211621 2 i i c98aa4 c
51071 211608 2 i i b8a890 sc
51102 211624 2 i i 8f5a70 c
50981 211648 2 i i bcc0c4 c
50999 211562 2 - - ecd69a
51037 211578 2 i - d8c8a0
51021 211722 2 - i e9e4d8 c
51011 211699 3 i i d890b8 b
51004 211725 2 i i cfc4ae s
50987 211734 2 - i e8e4da c
50963 211733 1 i - d8d0c0 b
50978 211693 1 i i 6a3a34 r
50945 211724 3 - - a8553c
50940 211706 2 t - b83a44 c
50977 211673 2 i i 7a5a44 c
50919 211697 3 i i b87a4a r
50925 211659 4 - - 3f5fa0
50894 211682 3 i - d8a030 c
50871 211686 2 i - d8cdb4
50826 211686 2 i i e0cf98 r`;
// the names of what everybody knows by its name: public places, Malayalam and English (shops have the game's own). [board, ink]
export const NAMES = { toilets: ['കേളകം ബസ് സ്റ്റാൻഡ്', 'KELAKAM BUS STAND TOILET COMPLEX', '#e9cf96', '#5a2a20'], supplyco: ['സപ്ലൈകോ', 'SUPPLYCO', '#0d7a3c', '#ffffff'], pwd: ['പൊതുമരാമത്ത് വിശ്രമ കേന്ദ്രം', 'PWD REST HOUSE, PERAVOOR', '#7a1f1c', '#fff3d6'], autos: ['ഓട്ടോ സ്റ്റാൻഡ്', 'AUTO STAND, MANATHANA', '#f2c21a', '#1c1c1c'], manathana: ['മണത്തണ', 'MANATHANA', '#0f6b3f', '#ffffff'], kanichar: ['കണിച്ചാർ', 'KANICHAR', '#0f6b3f', '#ffffff'],
  antony: ['സെന്റ് ആന്റണീസ് ദേവാലയം', "ST. ANTONY'S CHURCH, MANJALAMPURAM", '#f7f4ea', '#1f3f7a'], school: ['മഞ്ഞളാംപുറം യു.പി. സ്കൂൾ', 'MANJALAMPURAM U.P. SCHOOL, KELAKAM', '#f4f0f2', '#8a1f4a'], joseph: ['സെന്റ് ജോസഫ്സ് ദേവാലയം', "ST. JOSEPH'S CHURCH, KELAKAM", '#1d2350', '#f2d98a'],
  hotel: ['ഹോട്ടൽ മലയോരം', 'HOTEL MALAYORAM  RESTAURANT', '#1c1d22', '#f2c84a'], police: ['പോലീസ് സ്റ്റേഷൻ', 'POLICE STATION, KELAKAM', '#1d3f8a', '#ffffff'], kottiyoor: ['കൊട്ടിയൂർ ക്ഷേത്രം', 'KOTTIYOOR TEMPLE', '#0f6b3f', '#ffffff'], hospital: ['സാന്ത്വനം ആശുപത്രി', 'SANTHWANAM HOSPITAL', '#eceae2', '#b8242a'],
  traders: ['കുന്നത്ത് ട്രേഡേഴ്സ്', 'KUNNATH TRADERS', '#eceae4', '#b8242a'],
  mdr: ['പേരാവൂർ - മണത്തണ റോഡ്', 'KERALA MDR  PERAVOOR - MANATHANA ROAD', '#0f6b3f', '#ffffff'], kulam: ['മണത്തണ വലിയ കുളം', 'MANATHANA VALIYA KULAM', '#e9e4d2', '#5a1f14'] };
// what the big boards along it advertise: nothing that exists. [Malayalam, English, ground, letters, band]
export const ADS = [['പൊന്നോണം ടെക്സ്റ്റൈൽസ്', 'PONNONAM TEXTILES', '#e3b62a', '#7a1420', '#7a1420'], ['കുന്നിമണി ജ്വല്ലറി', 'KUNNIMANI JEWELLERY', '#8a1430', '#f6d98a', '#d9a52a'], ['മഴവില്ല് പെയിന്റ്സ്', 'MAZHAVILLU PAINTS', '#f2f0e8', '#1f4f9a', '#c8322c'], ['കരിമ്പന സിമന്റ്', 'KARIMPANA CEMENT', '#1f5a9c', '#ffffff', '#e8a51c'], ['പുഴയോരം റിസോർട്ട്', 'PUZHAYORAM RESORT', '#1f6a4a', '#f4f0dc', '#e9e0b8'], ['ചില്ല ഫർണിച്ചർ', 'CHILLA FURNITURE', '#e9e2d0', '#6a2f1c', '#8a4a24'], ['മിന്നാമിന്നി ലൈറ്റ്സ്', 'MINNAMINNI LIGHTS', '#20242c', '#ffe27a', '#e8a51c'], ['കുടമാറ്റം കുടകൾ', 'KUDAMATTAM UMBRELLAS', '#c8322c', '#fff3d6', '#f0c63a'],
  ['അമ്പിളി ബേക്കറി', 'AMBILI BAKERY', '#f0d9b0', '#8a2a1c', '#c8642a'], ['വയലോരം അരി', 'VAYALORAM RICE', '#f0ecd8', '#1f6a3a', '#2f8a4c'], ['കൈത്താങ്ങ് ചിട്ടി', 'KAITHANGU CHITTY', '#1f8a6a', '#ffffff', '#0f4a3a'], ['പച്ചപ്പ് നഴ്സറി', 'PACHAPPU NURSERY', '#2f8a4c', '#f6f0d0', '#e8c52c'], ['തെന്നൽ ഫാൻസ്', 'THENNAL FANS', '#dfe9f0', '#1f3f7a', '#3f86b8'], ['മലയോരം ടയേഴ്സ്', 'MALAYORAM TYRES', '#26282c', '#f0c63a', '#b8242a']];
// what the map doesn't say is a mosque: x, z of its house (the owner's pictures 117 and 118 show its dome and its minaret; nobody has told its name)
export const MOSQUES = [[53639, 212764]];
// where every house right at the road is a shop, whatever the map calls it; the zebra crossings
export const FRONTS = [[2695, 2900], [6255, 6606], [7576, 7662], [8355, 8646], [8694, 8708], [8788, 8840], [8950, 8966], [9078, 9104], [9130, 9660]], ZEBRAS = [2834, 3768, 9268, 9388];
// what waits or is parked beside it: at, side, how far off the road's edge, a (auto) or c (car)
export const PARKED = [[2704, 'R', 1.6, 'a'], [2709, 'R', 1.6, 'a'], [2833.5, 'L', 1.3, 'a'], [2837, 'L', 1.3, 'a'], [2840.5, 'L', 1.3, 'a'], [2844, 'L', 1.3, 'a'], [2847.5, 'L', 1.3, 'a'], [2901, 'R', 1.5, 'c'], [2923, 'R', 1.2, 'c'], [2931, 'R', 1.2, 'a'], [3172, 'L', 1.8, 'c'], [3198, 'R', 2.2, 'c'], [3203, 'R', 5.2, 'c'], [3208, 'R', 2.4, 'c'], [3229, 'R', 2.2, 'c'], [3235, 'R', 2.4, 'c'], [3270, 'L', 1.4, 'c'],
  [3760, 'R', 1.5, 'a'], [6139, 'R', 1.5, 'c'], [6164, 'L', 3, 'c'], [6270, 'R', 1.6, 'a'], [6323, 'L', 1.8, 'c'], [6378, 'L', 1.6, 'a'], [6381.5, 'L', 1.6, 'a'], [6385, 'L', 1.6, 'a'], [6456, 'L', 3, 'c'], [6524, 'L', 3, 'c'],
  [6600, 'L', 1.6, 'a'], [6604, 'L', 1.6, 'a'], [6893, 'R', 1.3, 'a'], [6897, 'R', 1.3, 'a'], [6904, 'R', 1.5, 'm800'], [7588, 'R', 1.6, 'c'], [7628, 'L', 1.8, 'brezza'], [7657, 'L', 2.4, 'bolero'], [8131, 'L', 5, 'c'], [8135, 'L', 5, 'c'], [8139, 'L', 5, 'c'], [8143, 'L', 5.2, 'c'], [8261, 'R', 1.3, 'm800'], [8302, 'R', 3, 'bolero'], [8308, 'L', 1.5, 'minitruck'],
  [8364, 'R', 1.6, 'minitruck'], [8389, 'R', 2, 'a'], [8395, 'R', 2, 'c'], [8410, 'L', 1.8, 'c'], [8412, 'R', 2.2, 'minitruck'], [8417, 'R', 2, 'a'], [8425, 'L', 1.5, 'a'], [8445, 'R', 1.5, 'a'], [8449, 'R', 1.5, 'a'], [8456, 'R', 1.5, 'a'], [8460, 'R', 1.5, 'a'], [8462, 'L', 5, 'm800'], [8496, 'L', 3.4, 'c'], [8503, 'R', 1.6, 'a'], [8509, 'R', 1.8, 'minitruck'], [8521, 'R', 1.6, 'minitruck'], [8581, 'R', 2.4, 'brezza'], [8630, 'L', 3, 'c'], [8629, 'R', 2.6, 'ertiga'],
  [8756, 'R', 1.5, 'c'], [8786, 'R', 1.8, 'a'], [8834, 'L', 1.8, 'a'], [8858, 'R', 1.5, 'c'], [8867, 'R', 2.2, 'a'], [9048, 'R', 1.3, 'c'], [9094, 'R', 1.2, 'm800'], [9099, 'R', 1.2, 'ertiga'], [9112, 'R', 1.2, 'brezza'], [9152, 'L', 2, 'a'], [9170, 'L', 2, 'a'], [9238, 'L', 2, 'c'], [9254, 'L', 1.8, 'ertiga'], [9263, 'R', 1.8, 'a'], [9306, 'L', 2.4, 'bolero'],
  [9318, 'R', 1.3, 'm800'], [9341, 'R', 1.5, 'ertiga'], [9365, 'L', 1.8, 'bolero'], [9384, 'R', 1.3, 'c'], [9406, 'L', 1.4, 'a'], [9410, 'L', 1.4, 'a'], [9450, 'L', 1.5, 'c'], [9440, 'R', 1.5, 'm800'], [9459, 'R', 1.4, 'dzire'], [9458, 'L', 1.5, 'brezza'], [9545, 'L', 1.5, 'c'], [9533, 'R', 1.5, 'ertiga'], [9576, 'R', 1.5, 'a'], [9612, 'R', 1.2, 'c'], [9617, 'R', 1.2, 'm800'], [9622, 'R', 1.2, 'c'], [9618, 'L', 5, 'c'], [9624, 'L', 5, 'bolero'], [9654, 'L', 1.4, 'dzire']];
// the row of autos on the bus stand's square at Kelakam, and who else waits there: x, z, which way they look (degrees), a kind
export const STAND = [[51013, 211627, 90, 'a'], [51008.5, 211627, 90, 'a'], [51004, 211627, 90, 'a'], [50999.5, 211627, 90, 'a'], [50995, 211627, 90, 'a'], [50990.5, 211627, 90, 'a'], [51024, 211630, 60, 'a'], [51012, 211592, 0, 'c'], [51016, 211592, 0, 'bolero'], [51020, 211592, 0, 'c'], [50972, 211642, 20, 'c'], [50974, 211638, 20, 'c']];
// houses of the map that are something else there, or stand no more: a shrine, a sawmill, an open shed, a building site (x, z)
export const GONE = [[53551, 212699], [53557, 212693], [53551, 212693], [53006, 212432], [52658, 212220], [52155, 211947], [51788, 211684], [51591, 211645], [51579, 211645], [51391, 211604], [51395, 211591], [51380, 211602], [51353, 211597], [51357, 211578], [51206, 211571], [51195, 211570], [51178, 211576], [51710, 211651], [51659, 211614], [51661, 211592], [52290, 212029], [51567, 211623], [51586, 211624], [51592, 211645], [51580, 211646], [51403, 211631], [51180, 211616], [51217, 211613]];
// churches that are round in front under a dome: x, z, the name on the board (the map has a pet name for it)
export const DOMED = [[51682, 211602, "സെന്റ് ജോസഫ്സ് ദേവാലയം"]];
// petrol stations the map doesn't have: x, z, name
export const FUEL = [[51458, 211645, 'Indian Oil']];
