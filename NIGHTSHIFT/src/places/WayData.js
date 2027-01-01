// What stands along the road from Peravoor's Kottiyoor turn over Manathana to Kanichar, in metres from the turn, L or R as one drives on. Written down from the owner's own pictures of it (docs/places/peravoor-kanichar.md);
// none of them is in here, private shops and adverts have names of the game's own. Built by places/Wayside.js (banks, walls, plants, things) and places/Bazaar.js (the shop houses).
// (between 1400 and 2500 m nobody has photographed it yet: ordinary countryside there)
// the road's own line on the map, game x, z
export const LINE = [58950.7,212184,58928.5,212192,58911.8,212199,58888.5,212207,58839.4,212223,58790.5,212227,58771.5,212233,58756.6,212240,58741.4,212250,58727.7,212262,58714.5,212275,58608.2,212425,58567.1,212467,58508.9,212528,58470,212544,58436.5,212558,58370.2,212576,58328.3,212585,58310.8,212589,58307.8,212590,58297.2,212593,58288.9,212597,58278.1,212605,58268.6,212616,58246,212650,58238.1,212670,58233.7,212682,58228.7,212688,58221.7,212693,58207.5,212700,58177.9,212711,58141.6,212724,58118,212736,58100,212748,58076,212768,58065.2,212782,58060.6,212788,58059,212795,58069.5,212829,58074.3,212848,58073.7,212865,58071.8,212874,58069.3,212880,58064.2,212886,58047.1,212909,58035,212922,58025.9,212928,58013.2,212932,58004.1,212932,57993.9,212930,57981.3,212927,57972.6,212929,57967,212934,57961.7,212942,57961.6,212952,57962.7,212960,57962.3,212967,57959.9,212973,57955.8,212982,57952.3,212990,57949.8,213000,57948.3,213011,57944,213042,57938.2,213051,57930.6,213058,57919,213063,57900.2,213066,57889.2,213071,57877.9,213077,57872.1,213085,57869.4,213090,57866.2,213104,57849.7,213168,57797.8,213191,57779.8,213198,57760.6,213207,57728.2,213221,57667.5,213248,57606,213274,57561.4,213274,57518.1,213274,57509,213274,57494.1,213274,57399.4,213274,57375,213274,57344.7,213274,57282.7,213272,57214.8,213270,57150.5,213269,57099.7,213246,57046.8,213222,57031.9,213217,57013.7,213215,56968.5,213214,56961.6,213215,56957.8,213219,56945.5,213239,56938.8,213247,56930.4,213252,56899.4,213265,56864.3,213276,56842.7,213285,56808.8,213294,56793.7,213298,56782.9,213303,56773.2,213310,56767.9,213316,56761.7,213327,56758.4,213333,56752.6,213342,56749.2,213348,56747.8,213355,56745.5,213370,56746.3,213379,56747.9,213388,56747.9,213397,56744.9,213400,56742.1,213401,56735.3,213402,56718.6,213403,56711.8,213404,56706.9,213405,56687.3,213413,56678.5,213417,56675.6,213420,56671.4,213422,56663.2,213423,56648.5,213424,56625.3,213421,56591.6,213417,56571.5,213416,56559,213419,56548.8,213424,56517.8,213453,56493,213475,56471.1,213490,56452.9,213504,56429.9,213521,56400.9,213536,56362.5,213548,56314.8,213563,56299.8,213564,56269.7,213559,56240.6,213550,56220.4,213545,56204.2,213540,56195.1,213541,56189.6,213543,56180.5,213549,56174.4,213556,56157.8,213578,56138,213594,56115.8,213605,56095,213619,56072.9,213630,56053.2,213636,56023.1,213644,55988,213647,55959.5,213642,55935.1,213635,55884,213613,55861.3,213600,55854.7,213595,55837,213584,55826.6,213575,55777.2,213544,55762.5,213540,55740.8,213523,55710,213499,55652.9,213493,55610.2,213480,55595.1,213463,55576.6,213391,55551.4,213346,55525.3,213311,55493.6,213263,55462.7,213227,55419.4,213194,55401.7,213181,55375.5,213162,55341.2,213138,55304.9,213116,55280.2,213104,55254.4,213091,55224.6,213079,55186.6,213066,55127.4,213047,55089,213038,55061.4,213033,55024.9,213026,55002.2,213016,54973.4,212999,54951.9,212982,54920.2,212971,54883.6,212952,54863.7,212944,54855.7,212941,54834.6,212927,54821,212921,54788.5,212905,54782,212902,54763.4,212891,54736.9,212869,54717.7,212856,54681.7,212838,54661.5,212819,54644.1,212806,54636.7,212805,54622,212803,54599.7,212805,54570,212810,54543.3,212812,54511.2,212811,54470.7,212807,54444,212799,54428,212779,54406.5,212752,54381.6,212731,54356.5,212720,54328.2,212708,54280.5,212697,54257.4,212693,54244.2,212695,54200.7,212701,54175,212699,54149.2,212692,54125.5,212688,54109.2,212688,54064.7,212684,54024.7,212687,53993.4,212688,53975.8,212686,53957,212682,53935,212676,53890,212673,53852.2,212679,53826.2,212684,53814.3,212686,53802.2,212690,53764.5,212700,53749.7,212711,53736.5,212723,53714.8,212756,53710.4,212758,53706,212758,53696.6,212754,53687.6,212751,53675.7,212744,53654.6,212736,53639.8,212731,53599.5,212719,53561.9,212710,53541.9,212707,53508.8,212706,53468.5,212707,53429.8,212712,53404.7,212714,53381.1,212715,53360.2,212712,53342.8,212705,53334.1,212693,53319.6,212679,53308.6,212674,53300.9,212675];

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
shed R 2768 7 tin | hoard R 2796 3.6 2.2 yellow | tower R 2814 30 | flex R 2821 2844 | shed R 2850 6 tin | one R 2861 rain 4.6 2.3 | shed R 2867 5 blue | kiosk L 2846 wood | red L 2815 2850 3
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
name L 2922 3.4 2.9 3.2 0.7 side supplyco | name R 569 3.2 1.9 3.2 0.9 side pwd | name L 2829 2.6 2.2 2.2 0.6 side autos | name L 2508 1.6 1.7 1.7 0.55 ahead manathana | name L 5985 1.6 1.7 1.7 0.55 ahead kanichar
name L 2690 3 2.5 3.3 1.5 ahead mdr | name R 3012 3 1.5 2.6 0.7 side kulam
one L 6519 broad 5 2.1 | kiosk L 6513 wood | red L 6506 6536 7 | hoard R 6532 1.4 3 pale
`;
export const ROAD = TEXT.trim().split(/[\n|]+/).map((l) => l.trim()).filter(Boolean).map((l) => { const [k, side, a, ...r] = l.split(/\s+/); return { k, side, a: +a, r: r.map((v) => (Number.isNaN(+v) ? v : +v)) }; });
// without lines at its edges; with an unbroken one down the middle; without a kerb or a footpath, and no more houses than the map has (from, to)
export const BARE = [[20, 1400], [2500, 2650], [3530, 3900], [4240, 4600], [5930, 6100]], SOLID = [[185, 260], [820, 960], [1040, 1342], [2660, 2860], [2876, 3525], [3905, 4235], [5290, 5925]], COUNTRY = [[10, 1400], [2500, 6262], [6505, 6540]], EMPTY = [[10, 1400], [2500, 6540]];
// the map's houses along it: x, z, floors. The others near it are homes of two floors at the most
export const HOMES = [[58766, 212216, 2, 0, 0xf2f0ea], [58740, 212235, 1, 1], [58715, 212249, 2, 0, 0xf0e2a8], [58694, 212270, 2, 0, 0xe6e7e8], [58673, 212311, 2, 0, 0xf2f2ee], [58677, 212360, 1, 1, 0xd8a850], [58624, 212434, 2, 0, 0xefe4c4], [58517, 212495, 1], [58905, 212210, 1, 1], [58920, 212206, 1, 1],
  [56979, 213195, 1], [56885, 213254, 1], [56587, 213400, 1, 1, 0xe3a9a6], [56369, 213524, 1], [55719, 213488, 2, 1, 0xf2f2ee], [55872, 213569, 2], [55562, 213403, 1, 1, 0xc98a80], [55529, 213333, 1, 1, 0x9a5a42], [55518, 213319, 1, 1, 0xa0624a], [55510, 213303, 1, 1, 0x9a5a42], [55108, 213029, 1, 1, 0x6a4632], [55031, 213037, 1], [55025, 213000, 2, 0, 0x5fb8b0], [54862, 212916, 1, 1], [54849, 212906, 1, 1], [54785, 212925, 2, 0, 0xf4f4f0], [54762, 212908, 2, 0, 0xf4f4f0], [54743, 212896, 2, 0, 0xf4f4f0],
  [54715, 212874, 1, 1, 0xf2f0ea], [54670, 212844, 2, 0, 0xf2f2ee], [54655, 212839, 1, 0], [53997, 212703, 2, 0, 0xf4f4f0], [53909, 212656, 1, 1]];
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
53566 212699 2 - i f2f2ee`;
// the names of what everybody knows by its name: public places, Malayalam and English (shops have the game's own). [board, ink]
export const NAMES = { supplyco: ['സപ്ലൈകോ', 'SUPPLYCO', '#0d7a3c', '#ffffff'], pwd: ['പൊതുമരാമത്ത് വിശ്രമ കേന്ദ്രം', 'PWD REST HOUSE, PERAVOOR', '#7a1f1c', '#fff3d6'], autos: ['ഓട്ടോ സ്റ്റാൻഡ്', 'AUTO STAND, MANATHANA', '#f2c21a', '#1c1c1c'], manathana: ['മണത്തണ', 'MANATHANA', '#0f6b3f', '#ffffff'], kanichar: ['കണിച്ചാർ', 'KANICHAR', '#0f6b3f', '#ffffff'],
  mdr: ['പേരാവൂർ - മണത്തണ റോഡ്', 'KERALA MDR  PERAVOOR - MANATHANA ROAD', '#0f6b3f', '#ffffff'], kulam: ['മണത്തണ വലിയ കുളം', 'MANATHANA VALIYA KULAM', '#e9e4d2', '#5a1f14'] };
// what the map doesn't say is a mosque: x, z of its house (the owner's pictures 117 and 118 show its dome and its minaret; nobody has told its name)
export const MOSQUES = [[53639, 212764]];
// where every house right at the road is a shop, whatever the map calls it; the zebra crossings
export const FRONTS = [[2695, 2900], [6255, 6540]], ZEBRAS = [2834, 3768];
// what waits or is parked beside it: at, side, how far off the road's edge, a (auto) or c (car)
export const PARKED = [[2704, 'R', 1.6, 'a'], [2709, 'R', 1.6, 'a'], [2823, 'L', 1.3, 'a'], [2826.5, 'L', 1.3, 'a'], [2830, 'L', 1.3, 'a'], [2833.5, 'L', 1.3, 'a'], [2837, 'L', 1.3, 'a'], [2901, 'R', 1.5, 'c'], [2923, 'R', 1.2, 'c'], [2931, 'R', 1.2, 'a'], [3172, 'L', 1.8, 'c'], [3198, 'R', 2.2, 'c'], [3203, 'R', 5.2, 'c'], [3208, 'R', 2.4, 'c'], [3229, 'R', 2.2, 'c'], [3235, 'R', 2.4, 'c'], [3270, 'L', 1.4, 'c'],
  [3760, 'R', 1.5, 'a'], [6139, 'R', 1.5, 'c'], [6164, 'L', 3, 'c'], [6270, 'R', 1.6, 'a'], [6323, 'L', 1.8, 'c'], [6378, 'L', 1.6, 'a'], [6381.5, 'L', 1.6, 'a'], [6385, 'L', 1.6, 'a'], [6456, 'L', 3, 'c'], [6524, 'L', 3, 'c']];
