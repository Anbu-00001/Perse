# Label files used by test/real-label-probes.test.js and test/acme-sample.test.js

Each file is an FDA label (SPL XML) from DailyMed, gzipped to keep the repo small.
Source: National Library of Medicine, DailyMed (https://dailymed.nlm.nih.gov). The labels
are submitted to the FDA by the companies that make the medicines.

Current versions were read from `services/v2/spls/{set id}.xml` between 2026-11-25 and
2026-12-04 (Mounjaro, review; NovoLog on 2026-12-11); the two older Prolia versions (177, 180) and Enbrel version 197 (2026-12-04) from DailyMed's archive
(`getFile.cfm?type=zip&setid=...&version=...`). The SHA-256 is of the unzipped XML.

| File | Set id | Version | SHA-256 |
|---|---|---|---|
| abrilada-v8.xml.gz | 5ef1c7cf-466f-495e-8d13-82e2ddfa7a4f | 8 | d1ae66cf0b7aecbbb26bcf9496348a28eee23bbd332138bee3624ce9d70fbd3f |
| adalimumab-fkjp-v5.xml.gz | 5cde907d-6747-0e62-db25-1718ee717fe7 | 5 | 2804f4b10f754530c8f72b472ff1d2fd57e303e677742deed5e93c6025925e4a |
| amjevita-v38.xml.gz | 9c44bd5b-4464-40a4-8933-8680950f00f2 | 38 | 04095fa4f8e7213c257f2cf94053f240458e61c8c9cb9fa829059b6d16be5a58 |
| basaglar-v35.xml.gz | 0ad21db3-2b1c-4ed9-a687-bdd6a74d0aae | 35 | d77efe35e5df0029524d29fda9eff1eeb7e947391bf12c27e25aaa00260f5bd3 |
| cyltezo-v18.xml.gz | 115ea79b-7209-7f19-b35d-36ec0828fbf5 | 18 | a44a593e2356dac53d508d21f87c27d0f69899a0f9807233ea21bdbec693526c |
| hadlima-v13.xml.gz | 4774a951-3ce8-43b6-80b1-e6b23752aae6 | 13 | 2db7c4133b682657c1910834ba937a6e71945433e1a25a92e7e412838dfa346c |
| humalog-v87.xml.gz | c8ecbd7a-0e22-4fc7-a503-faa58c1b6f3f | 87 | ee41acc8513bbf94ebda27191e4b7ec8ba4af7cc1bc85a30f07b1516a8a33aac |
| humira-v2154.xml.gz | 608d4f0d-b19f-46d3-749a-7159aa5f933d | 2154 | 06b13f288416565f3c781b85462751338a7df379d9036f10570bb1c0582e729a |
| humulin-7030-v50.xml.gz | e245e0c5-b2d6-418b-baa4-1c3324292885 | 50 | 99a6896ce0d3ab19cd5174d30e20fb2ec89603aab038c77d85125d7da9e0b8e8 |
| idacio-v7.xml.gz | 43de75ac-1a37-4609-9edd-68bda2448a47 | 7 | 75f55682fcb74020adac062a1d8afd6c9d7bcba72430528168c8b086a62cb303 |
| imuldosa-v10.xml.gz | 2539a6cf-0fe5-1565-e063-6294a90a3618 | 10 | d421bd25b6dc853c79356e3975376aef0857457d020901bcd4c5251ca46433a3 |
| lantus-v35.xml.gz | d5e07a0c-7e14-4756-9152-9fea485d654a | 35 | 535d6c9aef778526d5e09e37fa49e921b165241559c33d77a6a169c7ab3b8830 |
| otulfi-v5.xml.gz | 853130e5-7406-4fd6-8138-ff2179195927 | 5 | a3d01eb34bc3354ec36c49fa36133fb8f3296fe800e8c13841f32430f793996e |
| ozempic-v20.xml.gz | adec4fd2-6858-4c99-91d4-531f5f2a2d79 | 20 | cc9ecba8cce6eec215db9a0db28ef3c1c63dce3ba746aaf3caa5c3e9cd956626 |
| prolia-v177.xml.gz | 49e5afe9-a0c7-40c4-af9f-f287a80c5c88 | 177 | cd100a6d52ff36c7829d02b8458c6c4094c1c4d37ecc854c920eac40f12ffec9 |
| prolia-v180.xml.gz | 49e5afe9-a0c7-40c4-af9f-f287a80c5c88 | 180 | 3da82c1b840e0f5f490d818c44f12d2ac3115aee017a7dd70e37b1bde0bda61c |
| pyzchiva-v17.xml.gz | e8a14922-7902-4d9f-8ba5-d91dccffed29 | 17 | 08382d449953e4c5e128105590a472268ea1c9202a66d5c17492a89b02876225 |
| selarsdi-v18.xml.gz | 87f75b59-e48b-47c7-a4c0-5fe5965660e7 | 18 | 5c06053b87d67174b8a219ec0625d48d282cd96c8d9c31a640ec1c14fd7ccb74 |
| simlandi-v28.xml.gz | 12f609c9-2088-bb05-e063-6394a90a9ecc | 28 | 5c675db06a18dad44395a3586e153d011271ebf6bc34a1eafb2147913785d9d2 |
| starjemza-v5.xml.gz | 8b72aa27-82cc-4c1b-be43-8b50e5e3d737 | 5 | 50e50187b1771b4d94fab17c3eed96de2b5574ca30475702e69bb9726a1b7eec |
| stelara-v49.xml.gz | c77a9664-e3bb-4023-b400-127aa53bca2b | 49 | 056b81b3f8acddf36b1bc468d41af1852a91e8206c164d0dde244cb99f0017d5 |
| steqeyma-v12.xml.gz | 66085e17-e3f2-4196-8c81-87448e804b0c | 12 | 0c6808000a8210af617dd5a333ef15c4076111f163b8e88e0351c29288fe2a30 |
| toujeo-v25.xml.gz | c9561d96-124d-48ca-982f-0aa1575bff36 | 25 | 7a637ac3fca02fb8a863c21015f210d13bbcfb4df08d55c7b5f545b13898a9d7 |
| wezlana-v9.xml.gz | a6c23978-09f0-4796-88f7-d0ce7e3ed04e | 9 | 81d46e1687efe7d2986869a3d78e819af6c4518e9b240eeba010d90cfe3802e4 |
| yesintek-v10.xml.gz | 12a75613-ee33-d30a-215b-2a51cfa19b00 | 10 | b28e07e03b857a22601c634873f42690e557dbb6531554c24e3ee18fee939b28 |
| yuflyma-v16.xml.gz | 526d626f-8c9f-496c-b838-00a73bb36383 | 16 | c1f7e289cc5645eaf121d5d669efa12aa09be8f33841552f763f72b73e15bc0c |
| yusimry-v16.xml.gz | 4cab600d-6950-409f-a6d8-d447da22cd95 | 16 | 56d21fa1a2e0fb7dd42f4757472500df26c8ea71180bffcaf1cb47a8ecc3d0fb |
| mounjaro-v41.xml.gz | d2d7da5d-ad07-4228-955f-cf7e355c8cc0 | 41 | 4686bdfb52c2948f5275fba9a73cd62addf635d4b68b4ee00176e5decf95b52f |
| etanercept-v197.xml.gz | a002b40c-097d-47a5-957f-7a7b1807af7f | 197 | ace6cae03f3e8577168d4f93041ff0f15ecd0cf5187867e5ffa25a9da18709e7 |
| darzalex-faspro-v34.xml.gz | 4bb241af-4299-4373-8762-2d6709515db0 | 34 | b5b21414c09800a885e7b9a1ea7aefbc957e0255490836e1e881772f3c2cf0d5 |
| taltz-v40.xml.gz | ac96658a-d7dc-4c7c-8928-2adcdf4318b2 | 40 | b3c56cc76e110cb347639ac1896d5fb14f70c72fe44f923efd9ca7e7e39e3dea |
| phesgo-v18.xml.gz | 27dd5e6b-72cd-458d-a015-cf4dab5800da | 18 | 3b0350308e429c713499ea241ba2adb30c472ff595f3bf5ffec988bdb766435e |
| novolog-v34.xml.gz | 3a1e73a2-3009-40d0-876c-b4cb2be56fc5 | 34 | 10a5aa0775b1e36c1006891960c4b54df7dbef95e3c60a5e9ad36d01362d9ea6 |
