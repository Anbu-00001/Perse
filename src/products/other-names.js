// 2542 words from the names of US medicines (openFDA's drug list, read 2026-12-17,
// public domain), without the names Perse holds, salts, dosage words and plain
// English. Only used to notice that a line is about a medicine Perse does not
// know, so its number is never read as the medicine named beside it.
export const OTHER_NAMES = new Set(`
abacavir abecma abeparvovec abilify abiraterone abrysvo absorica acarbose accrufer accucaine acetaminophen acetazolamide acetylcysteine aciphex
acitretin acthib acticlate activase activella actonel actoplus actos acular acuvail acyclovir adacel adakveo adasuve adcetris adcirca adderall addyi
adempas betaferon eculizumab soliris adenosine adenovirus adjuvanted adrenalin adsol adstiladrin advate advil adynovate adzenys adzynma aerosphere aerowash afinitor aflibercept
afrezza afstyla agalsidase agamree aggrastat agrositis agrylin ahzantive airduo airsupra akeega akovaz akten akynzeo alanine alaway albendazole
albenza albuked albuminex alburx albutein alcaftadine alcaine alcon aldactone aldurazyme alecensa alemtuzumab alendronate aleve alfuzosin
alglucosidase alhemo alkindi allbiz allegra allograft allopurinol alphagan alphanate alphanine alprazolam alprolix alrex altachlore altafluor altalube
alteplase altuviiio alunbrig alvaiz alvesco alyftrek alyglo alymsys amantadine ambelvist ambien ambrisentan amidate amikacin aminocaproic
aminophylline aminosyn amiodarone amitiza amitriptyline amlodipine ammonium amoxicillin amphadase amphetamine amphotericin ampicillin ampyra amrix
amtagvi amvuttra amylase anacaulase anafranil anascorp anastrozole anavip ancobon andexxa androgel anectine angeliq anifrolumab ankara anktiva anoro
ansuvimab antara anthim anthoxanthum anthrasil anticoagulant antihemophilic antimicrobial antithrombin antivenin antyze apadamtase apadaz apixaban
aplenzin apokyn apomorphine apraclonidine aprepitant apretude apriso aptiom aptivus aqneursa aquaease aquasol aqvesme arakoda aralast aranesp arava
arbli arcalyst archies arepanrix arestin arexvy arformoterol argatroban aricept arikayce arimidex aripiprazole aristada arixtra armlupeg armodafinil
arnuity aromasin arthrotec articadent articaine artifical artiss arynta asceniv asclera ascorbic asenapine asimtufii asmanex aspartate astagraf
atacand atebrioz atelvia atenolol atgam ativan atmeksi atnaa atoltivimab atomoxetine atoncy atorvaliq atorvastatin atovaquone atracurium atropen
atropine atrovent attruby aubagio aucatzyl augmentin augtyro aukelso aurovisc auryxia austedo autoleucel autotemcel auvelity avaclyr avalide avance
avapro avastin aveed avgemsi avlayah avonex avopef avsola awiqli axatilimab axetil axtle ayvakit azacitidine azactam azasite azathioprine azelastine
azilect azilsartan azithromycin azmiro azopt azstarys aztreonam azulfidine babybig bacitracin baclofen bactoshield bactrim bafiertam balfaxar balversa
banzel baqsimi baraclude basiliximab basix bavarian bavencio baxdela baxfendy bayer becaplermin beclomethasone beizray belatacept belbuca belimumab
belsomra benazepril bendamustine benefix benicar benlysta benoxinate benznidazole benzoate benzonatate benzoyl benztropine beovu bepirovirsen
bepotastine bepreve beqalzi beractant berinert berkley besilate besivance besponsa besremi betadine betalido betaloan betamethasone betapace betasept
betaseron betaxolol bethanechol bethkis betimol bevacizumab bevespi bexsero beyfortus bicalutamide bicillin bidil biktarvy biltricide bimatoprost
binosto biologixcare biorphen biothrax biotrue bisoprolol bivalirudin bivigam bixlenvo bizengri bkemv blenrep bleomycin blincyto blujepa boncresa
bondlido bonjesta boostrix bordetella bortezomib boruzu bosaya bosulif bosutinib botasun botox botulinum braftovi brecaparvovec brekiya brenzavvy
brevibloc brevital brexucabtagene breyanzi breyna breztri bridion brilinta brimonidine brineura brinsupri brinzolamide brisdelle briumvi brivaracetam
briviact brixadi brodalumab bromfenac bromocriptine bromsite brukinsa brynovin brytly bubblegum bulevirtide bumetanide bumex bunod buphenyl
bupivacaine bupivilog bupropion burkhart burosumab buspirone busulfan butalbital butorphanol butrans bydureon bylvay bynfezia byooviz byqlovi bysanti
bystolic cabenuva cabometyx caduet calcitonin calcitriol caldolor calmette calquence camcevi camphora camptosar camzyos cancidas candesartan
capecitabine caplyta caprelsa caproate capsular captopril capvaxive carafate carbaglu carbamazepine carbatrol carbidopa carbogen carboplatin
carboprost carboxymaltose carboxymethylcellulose cardene cardiolite cardizem cardura careall careone carespray carisoprodol carnitor carospir
carteolol carvedilol carvykti casgevy casodex caspofungin catapres catus caverject cavhanza cefadroxil cefazolin cefdinir cefepime cefotan cefotaxime
cefotetan cefoxitin cefpodoxime cefprozil ceftaroline ceftazidime ceftriaxone cefuroxime celebrex celecoxib celestone celexa cellcept celluvisc
celontin cemdisiran cenegermin cephalexin ceprotin cequa cerdelga cerebyx cetirizine cetuximab cevimeline chantix chemet chewable chewables
chikungunya childrens chloraprep chlordiazepoxide chlorhexidine chlorode chloroprocaine chlorothiazide chlorpromazine chlorthalidone chlorzoxazone
cholbam cholestyramine chorionic cialis cibinqo ciclopirox cilastatin cilexetil ciloxan cimduo cimerli cimetidine cinacalcet cinqair cinryze cipro
ciprofloxacin ciprofolxacin cisatracurium cisplatin citalopram citanest cladribine claforan clarinex clariscan clarithromycin claritin clavulanate
cleareyes clenpiq cleocin clesrovimab cleviprex clidinium cligavyx climara clindamycin cliniclean clinimix clobazam clobetasol clofarabine
clomipramine clonazepam clonidine clopidogrel clorazepate clostridium clotrimazole clozapine clozaril coagadex coartem cobenfy coccidioides codeine
colchicine colcrys colesevelam colestid colistimethate collagenase columvi combigan combipatch combivent combivir combogesic cometriq comirnaty
complera concerta concizumab conjupri consta contin contrave conzip copaxone copiktra cordran coreg corlanor corneacare cortef cortrosyn corvert
corynebacterium cosela cosopt cosyntropin cotellic cotempla covid coxanto cozaar creon cresemba crestor crexont crinone cromolyn crysvita ctexli
cupric cuprimine cutaquig cuvposa cuvrior cyanocobalamin cyclobenzaprine cyclogyl cyclomydril cyclopentolate cyclophosphamide cycloset cyclosporine
cyfendus cynodon cypionate cyproheptadine cyramza cystadane cystadrops cystagon cystaran cytarabine cytomel cytotec dabigatran dacarbazine
dactinomycin dactylis dactylon dalbavancin daliresp dalteparin danazol dantrium dantrolene danziten dapagliflozin dapsone daptacel daptomycin daraprim
darbepoetin darifenacin darunavir dasatinib daunorubicin daurismo dawnzera daxxify daybue daytrana dayvigo ddavp decitabine deferasirox deferoxamine
deflazacort degevma delandistrogene delestrogen delflex delstrigo delsym demerol demser deoxycholic depakote depen descovy desferal desflurane
desipramine desmoda desmopressin desonide desoximetasone desvenlafaxine detrol dexamethasone dexedrine dexilant dexlansoprazole dexlido
dexmedetomidine dexmethylphenidate dexrazoxane dextenza dextran dextroamphetamine dextromethorphan dezaparvovec dhivy diacomit dianeal diarrheal
diazepam dibasic diclegis diclofenac dicyclomine diethylpropion dificid diflucan difluprednate digifab digihaler digoxin dihydrochloride
dihydroergotamine dilantin dilaudid diltiazem dimeglumine dimenhydrinate dimesylate dimethyl dinitrate diovan dipentum diphenhydramine diphenoxylate
diphtheriae dipotassium diprivan dipyridamole diskets disoproxil disperz diuril divalproex divigel dobutamine docetaxel docivyx dofetilide dojolvi
donepezil dopamine doptelet doryx dorzolamide dotarem doubledex dovato doxazosin doxepin doxercalciferol doxil doxorubicin doxycycline draximage
drizalma dronabinol droperidol droptics droxia droxidopa duaklir duavee duetact dulera duloxetine duodote duramorph durezol durvalumab dutasteride
duvyzat dyanavel dyrenium dysport dyural eayonyum ecolab edarbi edarbyclor edecrin edisylate edluar edurant effexor effient efgartigimod eflapegrastim
egaten egrifta ekitna ekterly elatior elcys elepsia elevidys elfabrio eligard eliquis elitek ellence elmiron eloctate elotuzumab elranatamab elrexfio
eltrombopag elucirem elyxyb emapalumab emcitate emend emerphed emflaza empliciti emrelis emrosi emsam emtansine emtricitabine emtriva enalapril
enalaprilat encon endari enflonsia enfortumab engerix enoby enoxiluv ensacove entacapone entecavir entero entresto envarsus eohilia epaned epclusa
ephedrine epidiolex epinastine epinephrine epioxa epipen epivir eplerenone eplontersen eprontia eptifibatide equaline equetro eraxis erbitux
ergocalciferol eribulin erivedge erleada erlotinib ertaczo ertapenem ervebo erythromycin erzofri esbriet escitalopram eslicarbazepine esmolol
esomeprazole esperoct esterase esterified estradiol estrogens eszopiclone etabonate etcamah etexilate ethambutol ethinyl ethyl ethylsuccinate
etisparvovec etodolac etomidate etoposide etranacogene etravirine etuvetidigene everolimus evista evotaz evoxac evrysdi excedrin exdensur exelderm
exelon exforge exjade exondys exovisse exparel extraneal exxua eyecup eyeganics eyeleve eyeointment eyesaline eyesalve eyewash eylea eysuvis ezetimibe
fabhalta fabrazyme famciclovir famotidine fanapt fareston farxiga faslodex favlyxa fayuvi febuxostat feiba felbamate felbatol felodipine femara
femring fendall fenofibrate fensolvi fentanyl ferriprox festuca fetzima fexinidazole fibrin fibrinogen fibryga filkri filspari filsuvez fimbriae
finasteride fingolimod fintepla firazyr firdapse firmagon firstep firstflush firvanq flagyl flarex flecainide fleqsuvy flexhaler flobow flonase
flovent floxuridine fluad fluarix flublok flucelvax fluconazole flucytosine fludarabine fludeoxyglucose flulaval flumazenil flumist fluocinolone
fluocinonide fluorescein fluorescite fluorometholone fluorouracil fluoxetine fluphenazine flurbiprofen fluvoxamine fluzone focalin focinvez folic
fomepizole fondaparinux forane forfivo fosamax fosamil fosaprepitant foscarnet fosinopril fosphenytoin fosrenol fotivda foundayo fragmin freshkote
frindovyx fruzaqla fulphila fulvestrant fulvius furoscix furosemide fycompa fylnetra fyremadel gabapentin gablofen gadavist gadobutrol gadoterate
galafold galantamine gamastan gamifant gammagard gammaked gamunex ganciclovir ganirelix gardasil gasseous gastrocrom gastrografin gatifloxacin gavreto
gefurulimab gelato geltabs gemcitabine gemfibrozil gemtesa genglycos genosyl genotropin gentak gentamicin genteal genvoya geodon gigantea gilenya
gilotrif givlaari glatiramer glatopa gleevec gleolan gleostine glimepiride glipizide glofitamab glomerata gloperba glostrips glucagon glucotrol
glumetza glutaraldehyde gluvelop glyburide glycol glycopegylated glycopyrrolate glyrx glyxambi gocovri golytely gomekli gonadotropin gonio goodsense
goserelin gralise gramicidin grandiflorus granisetron granix guaifenesin guanfacine guerin gvoke haegarda haemophilus hafyera halobetasol haloperidol
hamamelis handihaler handwash harliku harvoni havrix heliox hemabate hemady hemagglutinin hemangeol hemgenix hemiclor hemofil hepagam heparin
hepcludex heplisav heptahydrate heptavalent hercessi hernexeos herzuma hetlioz hiberix hibiclens hibsago hicon hippurate hizentra horizant hovilpri
hoxlbin humate hyaluronate hycamtin hyclate hydralazine hydramaxpf hydrapf hydration hydrea hydrobalance hydrochloide hydrochlorothiazide hydrocodone
hydrocortisone hydromorphone hydropure hydroquinone hydroxocobalamin hydroxychloroquine hydroxyprogesterone hydroxyzine hylatears hymyyxgs hyoscyamine
hyperhep hyperrab hyperrho hypertet hypertonicity hypopen hypromellose hyqvia hyrnuo hysingla hytrulo hyzaar ibrance ibsrela ibtrozi ibuprofen
icatibant iclusig icodec icosapent icotyde idamycin idarubicin idelvion idhifa idkit idvynso ifosfamide igalmi iheezo ilaris ilevro iloperidone ilumya
imaavy imatinib imbruvica imcivree imdelltra imfinzi imipenem imipramine imitrex imjudo imkeldi imlygic immitis immunoglobulin imodium imovax impavido
improvue imuran inbrija incobotulinumtoxina increlex incruse indapamide inderal indocin indomethacin infanrix infed infilbray infliximab ingrezza
inhibitor inhub injectafer inluriyo inlyta inmazeb innopran inomax inpefa inqovi inrebic inspra intelence intersol intralipid intrathecal intuniv
invanz invega invokamet invokana inzirqo iodinated iohexol iomeprol iomeron iopamidol iopidine iosat ipilimumab ipratropium iqirvo irbesartan iressa
irinotecan isentress isethionate isoflurane isoleucine isoniazid isopropyl isoproterenol isopto isosorbide isosulfan isotretinoin istalol isturisa
itovebi ivermectin ivizia ixiaro ixinity iyuzeh jadenu jakafi jalyn janumet januvia japanese jardiance jascayd jatenzo javadin jaypirca jensen
jentadueto jesduvroq jeuveau jideytro jobevne joenja jornay journavx jubbonti jubereq juluca juvmo juxtapid jylamvo jynarque jynneos kadcyla kaletra
kalydeco kanjinti kapspargo karbinal katerzia kazano kcentra kedrab kenalog keppra kerendia ketalar ketamine ketoconazole ketorocaine ketorolac
ketotifen ketrolac keveyis khindivi kinrix kirsty kisqali kitabis klonopin klygefa koate kollourion komzifti korlym koselugo kovaltry krazati
krintafel kroger krystexxa kuvan kybella kygevvi kymriah kyprolis kyzatrex labetalol lacosamide lacri lacrifresh lactobionate lactulose laherparepvec
laioacdl lamictal lamisil lamivudine lamlique lamotrigine lampit lanoxin lansoprazole lanthanum lasix lastacaft latanoprostene latisse latuda lazcluze
leflunomide lenalidomide lensmate lentocilin lenvima lepnuns lerochol lerodalcibep letairis letibotulinumtoxina letrozole letybo leucine leucovorin
leukotrap leuprolide levalbuterol levetiracetam levobunolol levocarnitine levocetirizine levodopa levofloxacin levoleucovorin levonorgestrel
levothyroxine levoxyl lexapro lidocaine lidolog lifitegrast lifyorli likmez lincocin lincomycin linezolid linzess lioresal liothyronine lipase lipitor
lipofen liposome liqui liquigel liquigels lisdexamfetamine lisinopril litfulo lithium livalo livmarli loargys lokelma lomustine lonsurf loperamide
lopreeza lopressor lorazepam lorbrena loreev losartan lotemax lotensin loteprednol lotronex lovastatin loxapine lubiprostone lubrifresh lucentis
lucksky lukgain lumakras lumason lumify lumigan lumryz lunesta lupron lurasidone lybalvi lynparza lyrfigtu lyrica lysine lysodren lyvispah macrilen
macrobid macrocrystals maftivimab maintena malarone maletae manuka maraviroc marbeta marcaine mardex margenza margetuximab marinol mavyret maxiclens
maxidex maxitrol mayzent mecasermin meclizine medoxomil medrol medroloan megestrol meglumine meibo meijer mekinist meloxicam memantine membraneblue
menactra meningitidis meningococcal menquadfi menveo meperidine mepivacaine mepron meropenem mesalamine mesna mesnex mestinon metadate metaxalone
metformin methadone methazolamide methenamine methimazole methionine methocarbamol methohexital methotrexate methoxy methylene methylergonovine
methylin methylnaltrexone methylphenidate methylprednisolone methylsulfate methyltestosterone metoclopramide metolazone metopirone metoprolol
metronidazole mexiletine mflusiva miacalcin micafungin micardis michigan micro microspheres midazolam midodrine miebo milnacipran milrinone
milsaperidone mimrylo mineffect minivelle minocycline minoxidil miostat miplyffa mirabegron miralax mircera mirtazapine misoprostol mitomycin
mnexspike modafinil moderna mofetil mometasone monjuvi monoferric mononitrate montelukast morphine motegrity motofen motpoly motrin movantik
moxeparvovec moxifloxacin mresvia mucinex mulpleta multaq mupirocin mvasi mycapssa mycophenolate mycophenolic mydayis mydriacyl myfortic myobloc
myqorzo myrbetriq mysoline nabumetone nadolol nafcillin nalbuphine naloxone naltrexone nalxone namzaric naphazoline naphcon naprelan naproxen narcan
naropin natacyn nateglinide nebivolol nebulizer nebupent nedosiran neffy neisseria nelarabine nelkarmi neomycin neoral neostigmine nesina neupro
neurontin neutraflush nevanac nexavar nexium nexobrid niacin nicardipine nicoderm nicorette nicotine nifedipine niktimvo nilotinib ninlaro nintedanib
nipocalimab nirsevimab nitisinone nitrite nitro nitrofurantion nitrofurantoin nitroglycerin nitroprusside nitrostat nitrous nityr nivolumab nizoral
nordic norditropin norepinephrine norethindrone norgestimate norliqva norpace norpramin northera nortriptyline norvasc norvir nourianz noveha
novoeight novoseven noxafil noxivent nplate nrmrqz nucynta nufymco nuplazid nurtec nuvaxovid nuvigil nuwiq nymalize nypozi nystatin octagam octaplas
octreotide ocudose ocuflox ocufresh oderparepvec odesivimab ofloxacin oftal ogivri ogsiveo ohtuvayre ojjaara olamine olanzapine olipudase olmesartan
olopatadine olpruva olumiant omcazio omeprazole omlonti omnipaque omnitrope omperazole onabotulinumtoxina onasemnogene oncaspar ondansetron onedrop
ongentys ontruzant onureg opcon opdivo ophth opill opipza opsynvi optase optimel optiray optive orapred orenitram orfadin orilissa orkambi orladeyo
orphenadrine orserdu orzeyful oseltamivir oseni otezla otrexup ottffss ovine oxacillin oxalate oxaliplatin oxaydo oxazepam oxcarbazepine oxervate
oxtellar oxybutynin oxycodone oxycontin oxymorphone oxytocin paclitaxel padcev paliperidone palonosetron palsonify pamelor pamidronate pancreaze
pancrelipase panitumumab pantoprazole panzyga papaverine papillomavirus paque parenteral paricalcitol pariglasgene paroxetine parsabiv pasireotide
pataday pavblu paxil paxlovid pediarix pedvaxhib pegflilgrastim pegloticase pegunigalsidase pegvisomant pegylated pegzilarginase pemazyre pemetrexed
pemrydi penbraya penicillin penmenvy pentacel pentam pentamidine pentasa pentavalent pentetate pentobarbital pepcid perampanel perenne perforomist
perphenazine pertactin pertussis pertzye pfizerpen phelum phenazopyridine phendimetrazine phenergan pheniramine phentermine phentolamine phenylacetate
phenylalanine phenylephrine phenytoin phleum phospholine phyrago physicianscare phytonadione pifeltro pilocarpine pindolol pioglitazone piperacillin
piqray pirfenidone piroxicam pitavastatin pitocin plaquenil plasbumin plavix plazomicin plerixafor pneumococcal pneumovax podhaler pokonza polatuzumab
poliovirus polivy polocaine polycin polymyxin polysaccharide polyvalent pomalidomide pomalyst ponvory posaconazole povidine pradaxa pralatrexate
pralidoxime pramipexole prasugrel pratensis pravastatin prazosin precedex prednisolone prednisone pregabalin premarin prempro pressair prevacid
prevnar prevymis prezcobix prezista prialt prilosec primatene primidone priorix pristiq privigen proair procainamide procardia prochlorperazine
procysbi prodose profilnine progesterone prograf prolastin prolensa proline promacta promethazine prometrium propafenone proparacaine propiolactone
propofol propranolol propylene propylthiouracil proquad protamine protease proteinase prothrombin protonix protopam provayblue provigil provocholine
provon proxetil prozac prucalopride pseudoephedrine pulmicort pulmozyme pylera pyridostigmine pyridoxine pyrukynd qelbree qlosi qsymia quadracel
quadrivalent qudexy quelicin quetiapine quillichew quillivant quinapril qulipta qutenza quviviq qvantig rabavert rabeprazole raloxifene ramelteon
ramipril ramucirumab ranibizumab ranolazine rasagiline rasburicase rasonque rasuvo ravulizumab rayaldee rbugr rebinyn rebisufligene recombinate
recombivax recothrom redihaler reditabs reducer regadenoson regener reglan reinreude relenza releuko relexxii relieva reliever relistor relpax
relprevv remeron remeronsoltab remestemcel remifentanil remodulin renvela repaglinide respiclick respimat respules restasis restoril retacrit retaine
retevmo rethymic retin retrovir revatio revcovi revlimid revuforj rexulti reyataz reyvow rezdiffra rhinoost rhofade rhogam rhophylac rhopressa riabni
ribavirin rifampin rimabotulinumtoxinb rinvoq risedronate risperdal risperidone ritalin rivaroxaban rivastigmine rivfloza rixubis rizafilm rizatriptan
robaxin rocklatan rocuronium roflumilast rohto rolvedon romiplostim romvimza ropeginterferon ropidex ropinirole ropivacaine rosuvastatin rotarix
rotateq rotavirus roxicodone roxybond rozlytrek rubraca rufinamide rusfertide ruxience rybelsus rykindo rylaze ryoncil rytary ryzumvi sabril
saccharate sacubitril salagen samsca sandimmune sandostatin santyl saphnelo saphris sargramostim savaysa savella scemblix scopolamine sdamlo secuado
segluromet selenious selexipag selzentry sensipar sensorcaine sephience serevent serine seroquel sertraline serynth sevelamer sevenfact sevoflurane
seysara shingrix shusher signifor siklos sildenafil silenor silktears silodosin siltuximab simbrinza simtriyo simulect simvastatin sinemet singulair
sirolimus sirturo sitagliptin sogroya sohonos solifenacin soluprep soluspan solutab soluton somapacitan somavert sotalol sotatercept sovaldi sovuna
spansule spherule spikevax spinraza spiriva spironolactone spritam sprycel steglatro steglujan stimufend stiolto strattera strenza striverdi suboxone
substrain subunit succinat succinylcholine sucralfate sugammadex sular sulate sulbactam sulfacetamide sulfadiazine sulfamethoxazole sulfasalazine
sulfatrim sumatriptan sunitinib sunlenca sunosi suprane suprep sustenna sutab sutent switzerland sylvant sylvirene symbio sympazan syncytial syndros
synjardy synthroid systane tabrecta tachosil tacrolimus tadalafil tafasitamab tafinlar tafluprost tagamet tagrisso talimogene talzenna tamiflu
tamoxifen tamsulosin tapentadol tarlatamab tascenso tasigna tasmania tavalisse tazarotene tazicef tazobactam tecartus tecfidera technekow technelite
technetium tegretol tehcin tekturna telisotuzumab telmisartan temazepam tembexa temodar temozolomide tenecteplase tenivac tenofovir tenormin tepadina
terazosin terbinafine terbutaline teriflunomide terrell tesamorelin tetrabenazine tetracaine tetracycline tevimbra thalomid theophylline theratears
thiola thioridazine thiotepa thitfam threonine thrombate thrombin thymocyte thyrogen tiadylt tiazac ticagrelor ticovac tidefresh tigan tigecycline
tiglutik tikosyn timolol timoptic tindamax tiotropium tirofiban tirosint tisagenlecleucel tislelizumab tisseel tissueblue titration tivicay tizanidine
tizanidne tnkase tobradex tobramycin tobrex tofacitinib tofidence tokyo tolterodine tolvaptan topamax topcare topiramate toprol toronova torsemide
toviaz toxoid tracleer tradjenta tramadol trandolapril tranexamic transdermal travatan travoprost trazimera trazodone trelegy trelstar tremelimumab
treprostinil tretinoin triamcinolone triamterene triazolam tribenzor triesence trifluoperazine trifluridine trijardy trikafta trileptal triloan
trimethobenzamide trimethoprim trintellix trinza trioxide trisodium trivalent trokendi tropicamide trospium trumenba truqap truvada truxima tryptophan
tryptyr tudorza tudriqev tukysa twinrix tyenne typhi typhim tyrosine tyvaso tyzavan ubrelvy udenyca uline uloric ulspira ultane ultiva ultomiris
umeclidinium unasyn unikinesys unithroid upneeq uptravi urocit ursodiol uzedy vabrinty vaccinia vafseo valacyclovir valcyte valent valganciclovir
valine valium valproate valproic valsartan valtoco valtrex vancocin vancomycin vanflyta vaposteam vaproizing vaqta vardenafil varenicline varicella
varivax varizig varubi vascepa vasopressin vasostrict vasotec vaxchora vaxelis vaxneuvance vectibix vecuronium vedlube vedotin vegzelma velphoro
veltassa venclexta venlafaxine venofer veozah veppanu verapamil verkazia verquvo verzenio vevye vfend viagra viberzi vicks vigamox viibryd vijoice
vilazodone vimkunya vimpat viokace viracept viread virgiana visco visine visionblue visipaque vistaseal vitaphyte vitrakvi vivelle vivimusta vivotif
vizimpro voltaren vonvendi voquezna voranigo voriconazole vraylar vueway vusolimogene vybrique vykat vykoura vyloy vytorin vyvanse vyvgart vyzulta
wainua wakix walgreens warfarin waskyra welgemda wellbutrin weltruza widaplik willebrand winrevair winrho wixela xadago xalkori xanax xarelto xcopri
xdemvy xeljanz xelpros xelstrym xenazine xenoview xenpozyme xeomin xermelo xifaxan xigduo xiidra xipere xofluza xpect xpovio xtampza xtandi xylocaine
xyntha xyzal yervoy yesafili yimmugo yolakepe yupelri yutrepia yuvezzi yuviwel zaditor zafirlukast zaltrap zanaflex zarxio zegerid zegfrovy zejula
zemaira zemdri zemplar zenbexus zenocutuzumab zenpep zerviate zestoretic zestril zilbrysq zilucoplan zimhi zioptan ziprasidone zipsor zirabev zirgan
zithromax zituvimet zituvio zocor zokinvy zoladex zolbetuximab zoledronic zolgensma zolmitriptan zoloft zolpidem zolymbus zonegran zonisamide zortress
zoryve zostavax zoster zosyn zubsolv zunveyl zurzuvae zyclara zydelig zydis zylet zymaxid zymfentra zypitamag zyprexa zyrtec zytiga zyvox
`.trim().split(/\s+/));
