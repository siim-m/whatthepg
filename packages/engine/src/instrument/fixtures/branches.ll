; ModuleID = 'branches.c'
source_filename = "branches.c"
target datalayout = "e-m:e-p:32:32-p10:8:8-p20:8:8-i64:64-i128:128-f128:64-n32:64-S128-ni:1:10:20"
target triple = "wasm32-unknown-emscripten"

%struct.Header = type { i16, i16, [4 x i32] }
%union.Token = type { i32 }

$__covrec_C75A9C6D3FEB6215u = comdat any

$__covrec_24C90E62894EBDE0u = comdat any

$__covrec_21A8B38447C752A5u = comdat any

$__covrec_EBB27081C0FEAE53u = comdat any

$__covrec_BCCA2EC2D5D94ADFu = comdat any

$__covrec_4D2957F45EDC634Bu = comdat any

@__profn_judge = private constant [5 x i8] c"judge"
@last_error = hidden global i32 0, align 4, !dbg !0
@__profn_advance = private constant [7 x i8] c"advance"
@__profn_fill = private constant [4 x i8] c"fill"
@__profn_scan = private constant [4 x i8] c"scan"
@__profn_guard = private constant [5 x i8] c"guard"
@__profn_branches.c_double_it = private constant [20 x i8] c"branches.c:double_it"
@__covrec_C75A9C6D3FEB6215u = linkonce_odr hidden constant <{ i64, i32, i64, i64, [214 x i8] }> <{ i64 -4081778119220174315, i32 214, i64 1103564073666427386, i64 3823959453009572487, [214 x i8] c"\03\01\01\01\12\01\05\02\09\02\09\02\09F\0D\02\09\1E\09#\05\01\11\02\09\02\09F\15\02\09F\15\02\09\05\09\00\09\02\09\17\01\1B\01\0B\02\10\03\01\00\01\01\01\06\00\0F \05\02\00\06\00\0F\05\00\10\01\83\80\80\80\08\0C\01\03\00\07F\00\0A\01\82\80\80\80\08F\01\02\042F\00\06\00\13 \0D\12\00\06\00\13\14\00\0E\00\13\0D\00\14\01\83\80\80\80\08\0D\01\03\00\10\1A\01\12\00\1B \11F\00\12\00\1B\11\00\1D\00 \11\00!\01\83\80\80\80\08\11\01\03\00\10F\01\09\00\17 \156\00\09\00\17\15\00\19\00\9A\80\80\80\08\15\00\1A\00*6\00-\002\04\05\02\14\00D?\00\17\00:\00\00B\00C \00B\00B\00C\01F\01\0F\00\10" }>, section "__llvm_covfun", comdat, align 8
@__covrec_24C90E62894EBDE0u = linkonce_odr hidden constant <{ i64, i32, i64, i64, [93 x i8] }> <{ i64 2650665672057470432, i32 93, i64 262463375444412165, i64 3823959453009572487, [93 x i8] c"\01\01\03\01\05\01\09\01\0D\0D\01*\01\08\02\01\01\06\00\1A \05\02\00\06\00\1A\05\00\1B\01\83\80\80\80\08\05\01\03\00\16\01\01\06\00\19 \09\06\00\06\00\19\09\00\1A\01\83\80\80\80\08\09\01\03\00\10\01\01\06\00\18 \0D\0A\00\06\00\18\0D\00\19\01\83\80\80\80\08\0D\01\03\00\1E" }>, section "__llvm_covfun", comdat, align 8
@__covrec_21A8B38447C752A5u = linkonce_odr hidden constant <{ i64, i32, i64, i64, [14 x i8] }> <{ i64 2425385780060312229, i32 14, i64 0, i64 3823959453009572487, [14 x i8] c"\01\01\00\02\01D\01\0B\02\10\02\01\00\01" }>, section "__llvm_covfun", comdat, align 8
@__covrec_EBB27081C0FEAE53u = linkonce_odr hidden constant <{ i64, i32, i64, i64, [14 x i8] }> <{ i64 -1462983226350981549, i32 14, i64 0, i64 3823959453009572487, [14 x i8] c"\01\01\00\02\01Y\01\06\02\10\02\01\00\01" }>, section "__llvm_covfun", comdat, align 8
@__covrec_BCCA2EC2D5D94ADFu = linkonce_odr hidden constant <{ i64, i32, i64, i64, [51 x i8] }> <{ i64 -4843007034937226529, i32 51, i64 11262329944, i64 3823959453009572487, [51 x i8] c"\01\01\01\01\05\07\01c\01\04\02\01\01\06\00  \05\02\00\06\00 \05\00!\01\83\80\80\80\08\05\01\03\00\16\02\00\17\01\82\80\80\80\08\02\01\02\00\0A" }>, section "__llvm_covfun", comdat, align 8
@__covrec_4D2957F45EDC634Bu = linkonce_odr hidden constant <{ i64, i32, i64, i64, [9 x i8] }> <{ i64 5560071922040726347, i32 9, i64 24, i64 3823959453009572487, [9 x i8] c"\01\01\00\01\01\15\01\02\02" }>, section "__llvm_covfun", comdat, align 8
@__llvm_coverage_mapping = private constant { { i32, i32, i32, i32 }, [65 x i8] } { { i32, i32, i32, i32 } { i32 0, i32 65, i32 0, i32 6 }, [65 x i8] c"\02>\002/whatthepg/packages/engine/src/instrument/fixtures\0Abranches.c" }, section "__llvm_covmap", align 8
@llvm.used = appending global [7 x ptr] [ptr @__covrec_C75A9C6D3FEB6215u, ptr @__covrec_24C90E62894EBDE0u, ptr @__covrec_21A8B38447C752A5u, ptr @__covrec_EBB27081C0FEAE53u, ptr @__covrec_BCCA2EC2D5D94ADFu, ptr @__covrec_4D2957F45EDC634Bu, ptr @__llvm_coverage_mapping], section "llvm.metadata"

; Function Attrs: nounwind
define hidden double @judge(i32 noundef %count, double noundef %cost) #0 !dbg !29 {
entry:
  %retval = alloca double, align 8
  %count.addr = alloca i32, align 4
  %cost.addr = alloca double, align 8
  %amount = alloca i32, align 4
  %total = alloca double, align 8
  %cleanup.dest.slot = alloca i32, align 4
  %i = alloca i32, align 4
  store i32 %count, ptr %count.addr, align 4, !tbaa !41
    #dbg_declare(ptr %count.addr, !34, !DIExpression(), !42)
  store double %cost, ptr %cost.addr, align 8, !tbaa !43
    #dbg_declare(ptr %cost.addr, !35, !DIExpression(), !45)
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 0), !dbg !46
  call void @llvm.lifetime.start.p0(ptr %amount), !dbg !47
    #dbg_declare(ptr %amount, !36, !DIExpression(), !48)
  store i32 0, ptr %amount, align 4, !dbg !49, !tbaa !41
  call void @llvm.lifetime.start.p0(ptr %total), !dbg !50
    #dbg_declare(ptr %total, !38, !DIExpression(), !51)
  store double 0.000000e+00, ptr %total, align 8, !dbg !52, !tbaa !43
  %0 = load i32, ptr %count.addr, align 4, !dbg !53, !tbaa !41
  %cmp = icmp slt i32 %0, 0, !dbg !55
  br i1 %cmp, label %if.then, label %if.end, !dbg !56

if.then:                                          ; preds = %entry
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 1), !dbg !57
  br label %skipcount, !dbg !58

do.body:                                          ; No predecessors!
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 2), !dbg !57
  br label %skipcount, !dbg !58

skipcount:                                        ; preds = %do.body, %if.then
  store i32 7, ptr @last_error, align 4, !dbg !59, !tbaa !41
  store double -1.000000e+00, ptr %retval, align 8, !dbg !61
  store i32 1, ptr %cleanup.dest.slot, align 4
  br label %cleanup, !dbg !61

do.cond:                                          ; No predecessors!
  br label %do.end, !dbg !62

do.end:                                           ; preds = %do.cond
  br label %if.end, !dbg !62

if.end:                                           ; preds = %do.end, %entry
  %1 = load i32, ptr %count.addr, align 4, !dbg !63, !tbaa !41
  %cmp1 = icmp sgt i32 %1, 5, !dbg !65
  br i1 %cmp1, label %if.then2, label %if.end3, !dbg !66

if.then2:                                         ; preds = %if.end
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 3), !dbg !67
  store i32 1, ptr %amount, align 4, !dbg !68, !tbaa !41
  br label %if.end3, !dbg !69

if.end3:                                          ; preds = %if.then2, %if.end
  call void @llvm.lifetime.start.p0(ptr %i), !dbg !70
    #dbg_declare(ptr %i, !39, !DIExpression(), !71)
  store i32 0, ptr %i, align 4, !dbg !72, !tbaa !41
  br label %for.cond, !dbg !70

for.cond:                                         ; preds = %for.inc, %if.end3
  %2 = load i32, ptr %i, align 4, !dbg !73, !tbaa !41
  %3 = load i32, ptr %count.addr, align 4, !dbg !75, !tbaa !41
  %cmp4 = icmp slt i32 %2, %3, !dbg !76
  br i1 %cmp4, label %for.body, label %for.cond.cleanup, !dbg !77

for.cond.cleanup:                                 ; preds = %for.cond
  store i32 4, ptr %cleanup.dest.slot, align 4
  call void @llvm.lifetime.end.p0(ptr %i), !dbg !78
  br label %for.end

for.body:                                         ; preds = %for.cond
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 4), !dbg !79
  %4 = load double, ptr %cost.addr, align 8, !dbg !80, !tbaa !43
  %5 = load double, ptr %total, align 8, !dbg !81, !tbaa !43
  %add = fadd double %5, %4, !dbg !82
  store double %add, ptr %total, align 8, !dbg !83, !tbaa !43
  br label %for.inc, !dbg !84

for.inc:                                          ; preds = %for.body
  %6 = load i32, ptr %i, align 4, !dbg !85, !tbaa !41
  %inc = add nsw i32 %6, 1, !dbg !86
  store i32 %inc, ptr %i, align 4, !dbg !87, !tbaa !41
  br label %for.cond, !dbg !78, !llvm.loop !88

for.end:                                          ; preds = %for.cond.cleanup
  %7 = load i32, ptr %amount, align 4, !dbg !92, !tbaa !41
  %cmp5 = icmp eq i32 %7, 1, !dbg !93
  br i1 %cmp5, label %cond.true, label %cond.false, !dbg !94

cond.true:                                        ; preds = %for.end
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 5), !dbg !46
  %8 = load i32, ptr %count.addr, align 4, !dbg !95, !tbaa !41
  %call = call i32 @double_it(i32 noundef %8), !dbg !96
  %conv = sitofp i32 %call to double, !dbg !96
  br label %cond.end, !dbg !92

cond.false:                                       ; preds = %for.end
  %9 = load double, ptr %total, align 8, !dbg !97, !tbaa !43
  br label %cond.end, !dbg !92

cond.end:                                         ; preds = %cond.false, %cond.true
  %cond = phi double [ %conv, %cond.true ], [ %9, %cond.false ], !dbg !98
  store double %cond, ptr %retval, align 8, !dbg !99
  store i32 1, ptr %cleanup.dest.slot, align 4
  br label %cleanup, !dbg !99

cleanup:                                          ; preds = %cond.end, %skipcount
  call void @llvm.lifetime.end.p0(ptr %total), !dbg !100
  call void @llvm.lifetime.end.p0(ptr %amount), !dbg !100
  %10 = load double, ptr %retval, align 8, !dbg !101
  ret double %10, !dbg !102
}

; Function Attrs: nounwind
declare void @llvm.instrprof.increment(ptr, i64, i32, i32) #1

; Function Attrs: nocallback nofree nosync nounwind willreturn memory(argmem: readwrite)
declare void @llvm.lifetime.start.p0(ptr captures(none)) #2

; Function Attrs: nocallback nofree nosync nounwind willreturn memory(argmem: readwrite)
declare void @llvm.lifetime.end.p0(ptr captures(none)) #2

; Function Attrs: nounwind
define internal i32 @double_it(i32 noundef %value) #0 !dbg !103 {
entry:
  %value.addr = alloca i32, align 4
  store i32 %value, ptr %value.addr, align 4, !tbaa !41
    #dbg_declare(ptr %value.addr, !107, !DIExpression(), !108)
  call void @llvm.instrprof.increment(ptr @__profn_branches.c_double_it, i64 24, i32 1, i32 0), !dbg !109
  %0 = load i32, ptr %value.addr, align 4, !dbg !110, !tbaa !41
  %mul = mul nsw i32 %0, 2, !dbg !111
  ret i32 %mul, !dbg !112
}

; Function Attrs: nounwind
define hidden i32 @advance(ptr noundef %scan, i32 noundef %last, i32 noundef %direction) #0 !dbg !113 {
entry:
  %scan.addr = alloca ptr, align 4
  %last.addr = alloca i32, align 4
  %direction.addr = alloca i32, align 4
  store ptr %scan, ptr %scan.addr, align 4, !tbaa !129
    #dbg_declare(ptr %scan.addr, !126, !DIExpression(), !132)
  store i32 %last, ptr %last.addr, align 4, !tbaa !41
    #dbg_declare(ptr %last.addr, !127, !DIExpression(), !133)
  store i32 %direction, ptr %direction.addr, align 4, !tbaa !41
    #dbg_declare(ptr %direction.addr, !128, !DIExpression(), !134)
  call void @llvm.instrprof.increment(ptr @__profn_advance, i64 262463375444412165, i32 4, i32 0), !dbg !135
  %0 = load ptr, ptr %scan.addr, align 4, !dbg !136, !tbaa !129
  %position = getelementptr inbounds nuw i8, ptr %0, i32 0, !dbg !138
  %1 = load i32, ptr %position, align 4, !dbg !139, !tbaa !140
  %inc = add nsw i32 %1, 1, !dbg !142
  store i32 %inc, ptr %position, align 4, !dbg !143, !tbaa !140
  %cmp = icmp sgt i32 %inc, 3, !dbg !144
  br i1 %cmp, label %if.then, label %if.end, !dbg !145

if.then:                                          ; preds = %entry
  call void @llvm.instrprof.increment(ptr @__profn_advance, i64 262463375444412165, i32 4, i32 1), !dbg !146
  %2 = load ptr, ptr %scan.addr, align 4, !dbg !147, !tbaa !129
  %amount = getelementptr inbounds nuw i8, ptr %2, i32 12, !dbg !148
  store i32 1, ptr %amount, align 4, !dbg !149, !tbaa !150
  br label %if.end, !dbg !147

if.end:                                           ; preds = %if.then, %entry
  %3 = load ptr, ptr %scan.addr, align 4, !dbg !151, !tbaa !129
  %block = getelementptr inbounds nuw i8, ptr %3, i32 4, !dbg !153
  %4 = load i32, ptr %block, align 4, !dbg !153, !tbaa !154
  %5 = load i32, ptr %last.addr, align 4, !dbg !155, !tbaa !41
  %cmp1 = icmp ne i32 %4, %5, !dbg !156
  br i1 %cmp1, label %if.then2, label %if.end5, !dbg !157

if.then2:                                         ; preds = %if.end
  call void @llvm.instrprof.increment(ptr @__profn_advance, i64 262463375444412165, i32 4, i32 2), !dbg !158
  %6 = load ptr, ptr %scan.addr, align 4, !dbg !159, !tbaa !129
  %block3 = getelementptr inbounds nuw i8, ptr %6, i32 4, !dbg !160
  %7 = load i32, ptr %block3, align 4, !dbg !161, !tbaa !154
  %inc4 = add i32 %7, 1, !dbg !162
  store i32 %inc4, ptr %block3, align 4, !dbg !163, !tbaa !154
  br label %if.end5, !dbg !159

if.end5:                                          ; preds = %if.then2, %if.end
  %8 = load ptr, ptr %scan.addr, align 4, !dbg !164, !tbaa !129
  %block6 = getelementptr inbounds nuw i8, ptr %8, i32 4, !dbg !166
  %9 = load i32, ptr %block6, align 4, !dbg !166, !tbaa !154
  %10 = load i32, ptr %last.addr, align 4, !dbg !167, !tbaa !41
  %cmp7 = icmp ugt i32 %9, %10, !dbg !168
  br i1 %cmp7, label %if.then8, label %if.end10, !dbg !169

if.then8:                                         ; preds = %if.end5
  call void @llvm.instrprof.increment(ptr @__profn_advance, i64 262463375444412165, i32 4, i32 3), !dbg !170
  %11 = load i32, ptr %direction.addr, align 4, !dbg !171, !tbaa !41
  %12 = load ptr, ptr %scan.addr, align 4, !dbg !172, !tbaa !129
  %direction9 = getelementptr inbounds nuw i8, ptr %12, i32 8, !dbg !173
  store i32 %11, ptr %direction9, align 4, !dbg !174, !tbaa !175
  br label %if.end10, !dbg !172

if.end10:                                         ; preds = %if.then8, %if.end5
  %13 = load ptr, ptr %scan.addr, align 4, !dbg !176, !tbaa !129
  %block11 = getelementptr inbounds nuw i8, ptr %13, i32 4, !dbg !177
  %14 = load i32, ptr %block11, align 4, !dbg !178, !tbaa !154
  ret i32 %14, !dbg !179
}

; Function Attrs: nounwind
define hidden void @fill(ptr noundef %page, ptr noundef %hash, i32 noundef %at, ptr noundef %raw) #0 !dbg !180 {
entry:
  %page.addr = alloca ptr, align 4
  %hash.addr = alloca ptr, align 4
  %at.addr = alloca i32, align 4
  %raw.addr = alloca ptr, align 4
  %local = alloca %struct.Header, align 4
  store ptr %page, ptr %page.addr, align 4, !tbaa !208
    #dbg_declare(ptr %page.addr, !203, !DIExpression(), !210)
  store ptr %hash, ptr %hash.addr, align 4, !tbaa !211
    #dbg_declare(ptr %hash.addr, !204, !DIExpression(), !213)
  store i32 %at, ptr %at.addr, align 4, !tbaa !41
    #dbg_declare(ptr %at.addr, !205, !DIExpression(), !214)
  store ptr %raw, ptr %raw.addr, align 4, !tbaa !215
    #dbg_declare(ptr %raw.addr, !206, !DIExpression(), !216)
  call void @llvm.instrprof.increment(ptr @__profn_fill, i64 0, i32 1, i32 0), !dbg !217
  call void @llvm.lifetime.start.p0(ptr %local), !dbg !218
    #dbg_declare(ptr %local, !207, !DIExpression(), !219)
  %flags2 = getelementptr inbounds nuw i8, ptr %local, i32 2, !dbg !220
  store i16 -25536, ptr %flags2, align 2, !dbg !221, !tbaa !222
  %flags21 = getelementptr inbounds nuw i8, ptr %local, i32 2, !dbg !225
  %0 = load i16, ptr %flags21, align 2, !dbg !226, !tbaa !222
  %1 = load ptr, ptr %page.addr, align 4, !dbg !227, !tbaa !208
  %header = getelementptr inbounds nuw i8, ptr %1, i32 4, !dbg !228
  %flags22 = getelementptr inbounds nuw i8, ptr %header, i32 2, !dbg !229
  store i16 %0, ptr %flags22, align 2, !dbg !230, !tbaa !231
  %2 = load ptr, ptr %page.addr, align 4, !dbg !234, !tbaa !208
  %next = getelementptr inbounds nuw i8, ptr %2, i32 24, !dbg !235
  %3 = load ptr, ptr %next, align 4, !dbg !235, !tbaa !236
  %flags = getelementptr inbounds nuw i8, ptr %3, i32 0, !dbg !237
  store i16 -15536, ptr %flags, align 4, !dbg !238, !tbaa !239
  %4 = load ptr, ptr %page.addr, align 4, !dbg !240, !tbaa !208
  %header3 = getelementptr inbounds nuw i8, ptr %4, i32 4, !dbg !241
  %hashes = getelementptr inbounds nuw i8, ptr %header3, i32 4, !dbg !242
  %5 = load i32, ptr %at.addr, align 4, !dbg !243, !tbaa !41
  %arrayidx = getelementptr inbounds [4 x i8], ptr %hashes, i32 %5, !dbg !240
  store i32 -1294967296, ptr %arrayidx, align 4, !dbg !244, !tbaa !41
  %6 = load ptr, ptr %hash.addr, align 4, !dbg !245, !tbaa !211
  store i32 -294967296, ptr %6, align 4, !dbg !246, !tbaa !41
  %7 = load ptr, ptr %hash.addr, align 4, !dbg !247, !tbaa !211
  %incdec.ptr = getelementptr inbounds nuw i8, ptr %7, i32 4, !dbg !248
  store ptr %incdec.ptr, ptr %hash.addr, align 4, !dbg !249, !tbaa !211
  %8 = load ptr, ptr %hash.addr, align 4, !dbg !250, !tbaa !211
  store i32 1, ptr %8, align 4, !dbg !251, !tbaa !41
  %9 = load ptr, ptr %raw.addr, align 4, !dbg !252, !tbaa !215
  %10 = load i32, ptr %at.addr, align 4, !dbg !253, !tbaa !41
  %arrayidx4 = getelementptr inbounds [4 x i8], ptr %9, i32 %10, !dbg !254
  store i32 5, ptr %arrayidx4, align 4, !dbg !255, !tbaa !41
  call void @llvm.lifetime.end.p0(ptr %local), !dbg !256
  ret void, !dbg !257
}

; Function Attrs: nounwind
define hidden void @scan(ptr noundef %token, i32 noundef %value) #0 !dbg !258 {
entry:
  %token.addr = alloca ptr, align 4
  %value.addr = alloca i32, align 4
  %local = alloca %union.Token, align 4
  store ptr %token, ptr %token.addr, align 4, !tbaa !274
    #dbg_declare(ptr %token.addr, !271, !DIExpression(), !276)
  store i32 %value, ptr %value.addr, align 4, !tbaa !41
    #dbg_declare(ptr %value.addr, !272, !DIExpression(), !277)
  call void @llvm.instrprof.increment(ptr @__profn_scan, i64 0, i32 1, i32 0), !dbg !278
  call void @llvm.lifetime.start.p0(ptr %local), !dbg !279
    #dbg_declare(ptr %local, !273, !DIExpression(), !280)
  %0 = load i32, ptr %value.addr, align 4, !dbg !281, !tbaa !41
  %1 = load ptr, ptr %token.addr, align 4, !dbg !282, !tbaa !274
  store i32 %0, ptr %1, align 4, !dbg !283, !tbaa !284
  %2 = load i32, ptr %value.addr, align 4, !dbg !285, !tbaa !41
  store i32 %2, ptr %local, align 4, !dbg !286, !tbaa !284
  %3 = load ptr, ptr %token.addr, align 4, !dbg !287, !tbaa !274
  call void @llvm.memcpy.p0.p0.i32(ptr align 4 %3, ptr align 4 %local, i32 4, i1 false), !dbg !288, !tbaa.struct !289
  call void @llvm.lifetime.end.p0(ptr %local), !dbg !290
  ret void, !dbg !291
}

; Function Attrs: nocallback nofree nosync nounwind willreturn memory(argmem: readwrite)
declare void @llvm.memcpy.p0.p0.i32(ptr noalias writeonly captures(none), ptr noalias readonly captures(none), i32, i1 immarg) #2

; Function Attrs: nounwind
define hidden i32 @guard(ptr noundef %place) #0 !dbg !292 {
entry:
  %retval = alloca i32, align 4
  %place.addr = alloca ptr, align 4
  store ptr %place, ptr %place.addr, align 4, !tbaa !215
    #dbg_declare(ptr %place.addr, !296, !DIExpression(), !297)
  call void @llvm.instrprof.increment(ptr @__profn_guard, i64 11262329944, i32 2, i32 0), !dbg !298
  %0 = load ptr, ptr %place.addr, align 4, !dbg !299, !tbaa !215
  %call = call i32 @__sigsetjmp(ptr noundef %0, i32 noundef 0) #4, !dbg !301
  %cmp = icmp eq i32 %call, 0, !dbg !302
  br i1 %cmp, label %if.then, label %if.end, !dbg !303

if.then:                                          ; preds = %entry
  call void @llvm.instrprof.increment(ptr @__profn_guard, i64 11262329944, i32 2, i32 1), !dbg !304
  %call1 = call i32 @double_it(i32 noundef 1), !dbg !305
  store i32 %call1, ptr %retval, align 4, !dbg !306
  br label %return, !dbg !306

if.end:                                           ; preds = %entry
  store i32 0, ptr %retval, align 4, !dbg !307
  br label %return, !dbg !307

return:                                           ; preds = %if.end, %if.then
  %1 = load i32, ptr %retval, align 4, !dbg !308
  ret i32 %1, !dbg !309
}

; Function Attrs: returns_twice
declare !dbg !310 i32 @__sigsetjmp(ptr noundef, i32 noundef) #3

attributes #0 = { nounwind "no-trapping-math"="true" "stack-protector-buffer-size"="8" "target-cpu"="generic" "target-features"="+bulk-memory,+bulk-memory-opt,+call-indirect-overlong,+exception-handling,+multivalue,+mutable-globals,+nontrapping-fptoint,+reference-types,+sign-ext" }
attributes #1 = { nounwind }
attributes #2 = { nocallback nofree nosync nounwind willreturn memory(argmem: readwrite) }
attributes #3 = { returns_twice "no-trapping-math"="true" "stack-protector-buffer-size"="8" "target-cpu"="generic" "target-features"="+bulk-memory,+bulk-memory-opt,+call-indirect-overlong,+exception-handling,+multivalue,+mutable-globals,+nontrapping-fptoint,+reference-types,+sign-ext" }
attributes #4 = { returns_twice }

!llvm.dbg.cu = !{!2}
!llvm.module.flags = !{!18, !19, !20, !21, !22}
!llvm.ident = !{!23}
!llvm.errno.tbaa = !{!24}

!0 = !DIGlobalVariableExpression(var: !1, expr: !DIExpression())
!1 = distinct !DIGlobalVariable(name: "last_error", scope: !2, file: !3, line: 17, type: !11, isLocal: false, isDefinition: true)
!2 = distinct !DICompileUnit(language: DW_LANG_C11, file: !3, producer: "clang version 24.0.0git (https://github.com/llvm/llvm-project 57e4f60633e86b57c995d8415ee79b26f9f30c7c)", isOptimized: true, runtimeVersion: 0, emissionKind: FullDebug, enums: !4, retainedTypes: !15, globals: !17, splitDebugInlining: false, nameTableKind: None)
!3 = !DIFile(filename: "branches.c", directory: "/whatthepg/packages/engine/src/instrument/fixtures")
!4 = !{!5, !10}
!5 = !DICompositeType(tag: DW_TAG_enumeration_type, file: !3, line: 4, baseType: !6, size: 32, elements: !7)
!6 = !DIBasicType(name: "unsigned int", size: 32, encoding: DW_ATE_unsigned)
!7 = !{!8, !9}
!8 = !DIEnumerator(name: "FEW", value: 0)
!9 = !DIEnumerator(name: "MANY", value: 1)
!10 = !DICompositeType(tag: DW_TAG_enumeration_type, file: !3, line: 5, baseType: !11, size: 32, elements: !12)
!11 = !DIBasicType(name: "int", size: 32, encoding: DW_ATE_signed)
!12 = !{!13, !14}
!13 = !DIEnumerator(name: "BACKWARD", value: -1)
!14 = !DIEnumerator(name: "FORWARD", value: 1)
!15 = !{!16}
!16 = !DIDerivedType(tag: DW_TAG_pointer_type, baseType: !6, size: 32)
!17 = !{!0}
!18 = !{i32 2, !"EnableValueProfiling", i32 0}
!19 = !{i32 7, !"Dwarf Version", i32 4}
!20 = !{i32 2, !"Debug Info Version", i32 3}
!21 = !{i32 1, !"exception-model", !"wasm"}
!22 = !{i32 2, !"debugger-tuning", !"gdb"}
!23 = !{!"clang version 24.0.0git (https://github.com/llvm/llvm-project 57e4f60633e86b57c995d8415ee79b26f9f30c7c)"}
!24 = !{!25, !26, i64 0}
!25 = !{!"__libc_errno", !26, i64 0}
!26 = !{!"int", !27, i64 0}
!27 = !{!"omnipotent char", !28, i64 0}
!28 = !{!"Simple C/C++ TBAA"}
!29 = distinct !DISubprogram(name: "judge", scope: !3, file: !3, line: 26, type: !30, scopeLine: 27, flags: DIFlagPrototyped | DIFlagAllCallsDescribed, spFlags: DISPFlagDefinition | DISPFlagOptimized, unit: !2, retainedNodes: !33, keyInstructions: true)
!30 = !DISubroutineType(types: !31)
!31 = !{!32, !11, !32}
!32 = !DIBasicType(name: "double", size: 64, encoding: DW_ATE_float)
!33 = !{!34, !35, !36, !38, !39}
!34 = !DILocalVariable(name: "count", arg: 1, scope: !29, file: !3, line: 26, type: !11)
!35 = !DILocalVariable(name: "cost", arg: 2, scope: !29, file: !3, line: 26, type: !32)
!36 = !DILocalVariable(name: "amount", scope: !29, file: !3, line: 28, type: !37)
!37 = !DIDerivedType(tag: DW_TAG_typedef, name: "Amount", file: !3, line: 4, baseType: !5)
!38 = !DILocalVariable(name: "total", scope: !29, file: !3, line: 29, type: !32)
!39 = !DILocalVariable(name: "i", scope: !40, file: !3, line: 35, type: !11)
!40 = distinct !DILexicalBlock(scope: !29, file: !3, line: 35, column: 2)
!41 = !{!26, !26, i64 0}
!42 = !DILocation(line: 26, column: 11, scope: !29)
!43 = !{!44, !44, i64 0}
!44 = !{!"double", !27, i64 0}
!45 = !DILocation(line: 26, column: 25, scope: !29)
!46 = !DILocation(line: 0, scope: !29)
!47 = !DILocation(line: 28, column: 2, scope: !29)
!48 = !DILocation(line: 28, column: 10, scope: !29)
!49 = !DILocation(line: 28, column: 10, scope: !29, atomGroup: 1, atomRank: 1)
!50 = !DILocation(line: 29, column: 2, scope: !29)
!51 = !DILocation(line: 29, column: 10, scope: !29)
!52 = !DILocation(line: 29, column: 10, scope: !29, atomGroup: 2, atomRank: 1)
!53 = !DILocation(line: 31, column: 6, scope: !54)
!54 = distinct !DILexicalBlock(scope: !29, file: !3, line: 31, column: 6)
!55 = !DILocation(line: 31, column: 12, scope: !54, atomGroup: 3, atomRank: 2)
!56 = !DILocation(line: 31, column: 12, scope: !54, atomGroup: 3, atomRank: 1)
!57 = !DILocation(line: 0, scope: !54)
!58 = !DILocation(line: 32, column: 3, scope: !54)
!59 = !DILocation(line: 32, column: 3, scope: !60, atomGroup: 4, atomRank: 1)
!60 = distinct !DILexicalBlock(scope: !54, file: !3, line: 32, column: 3)
!61 = !DILocation(line: 32, column: 3, scope: !60, atomGroup: 5, atomRank: 1)
!62 = !DILocation(line: 32, column: 3, scope: !60)
!63 = !DILocation(line: 33, column: 6, scope: !64)
!64 = distinct !DILexicalBlock(scope: !29, file: !3, line: 33, column: 6)
!65 = !DILocation(line: 33, column: 12, scope: !64, atomGroup: 6, atomRank: 2)
!66 = !DILocation(line: 33, column: 12, scope: !64, atomGroup: 6, atomRank: 1)
!67 = !DILocation(line: 0, scope: !64)
!68 = !DILocation(line: 34, column: 10, scope: !64, atomGroup: 7, atomRank: 1)
!69 = !DILocation(line: 34, column: 3, scope: !64)
!70 = !DILocation(line: 35, column: 7, scope: !40)
!71 = !DILocation(line: 35, column: 11, scope: !40)
!72 = !DILocation(line: 35, column: 11, scope: !40, atomGroup: 8, atomRank: 1)
!73 = !DILocation(line: 35, column: 18, scope: !74)
!74 = distinct !DILexicalBlock(scope: !40, file: !3, line: 35, column: 2)
!75 = !DILocation(line: 35, column: 22, scope: !74)
!76 = !DILocation(line: 35, column: 20, scope: !74, atomGroup: 9, atomRank: 1)
!77 = !DILocation(line: 35, column: 2, scope: !40, atomGroup: 10, atomRank: 1)
!78 = !DILocation(line: 35, column: 2, scope: !74)
!79 = !DILocation(line: 0, scope: !74)
!80 = !DILocation(line: 36, column: 12, scope: !74)
!81 = !DILocation(line: 36, column: 9, scope: !74)
!82 = !DILocation(line: 36, column: 9, scope: !74, atomGroup: 11, atomRank: 2)
!83 = !DILocation(line: 36, column: 9, scope: !74, atomGroup: 11, atomRank: 1)
!84 = !DILocation(line: 36, column: 3, scope: !74, atomGroup: 13, atomRank: 1)
!85 = !DILocation(line: 35, column: 30, scope: !74)
!86 = !DILocation(line: 35, column: 30, scope: !74, atomGroup: 12, atomRank: 2)
!87 = !DILocation(line: 35, column: 30, scope: !74, atomGroup: 12, atomRank: 1)
!88 = distinct !{!88, !89, !90, !91}
!89 = !DILocation(line: 35, column: 2, scope: !40)
!90 = !DILocation(line: 36, column: 12, scope: !40)
!91 = !{!"llvm.loop.mustprogress"}
!92 = !DILocation(line: 37, column: 9, scope: !29)
!93 = !DILocation(line: 37, column: 16, scope: !29, atomGroup: 15, atomRank: 2)
!94 = !DILocation(line: 37, column: 9, scope: !29, atomGroup: 15, atomRank: 1)
!95 = !DILocation(line: 37, column: 36, scope: !29)
!96 = !DILocation(line: 37, column: 26, scope: !29)
!97 = !DILocation(line: 37, column: 45, scope: !29)
!98 = !DILocation(line: 37, column: 9, scope: !29, atomGroup: 14, atomRank: 2)
!99 = !DILocation(line: 37, column: 2, scope: !29, atomGroup: 14, atomRank: 1)
!100 = !DILocation(line: 38, column: 1, scope: !29)
!101 = !DILocation(line: 38, column: 1, scope: !29, atomGroup: 16, atomRank: 2)
!102 = !DILocation(line: 38, column: 1, scope: !29, atomGroup: 16, atomRank: 1)
!103 = distinct !DISubprogram(name: "double_it", scope: !3, file: !3, line: 20, type: !104, scopeLine: 21, flags: DIFlagPrototyped | DIFlagAllCallsDescribed, spFlags: DISPFlagLocalToUnit | DISPFlagDefinition | DISPFlagOptimized, unit: !2, retainedNodes: !106, keyInstructions: true)
!104 = !DISubroutineType(types: !105)
!105 = !{!11, !11}
!106 = !{!107}
!107 = !DILocalVariable(name: "value", arg: 1, scope: !103, file: !3, line: 20, type: !11)
!108 = !DILocation(line: 20, column: 15, scope: !103)
!109 = !DILocation(line: 0, scope: !103)
!110 = !DILocation(line: 22, column: 9, scope: !103)
!111 = !DILocation(line: 22, column: 15, scope: !103, atomGroup: 1, atomRank: 2)
!112 = !DILocation(line: 22, column: 2, scope: !103, atomGroup: 1, atomRank: 1)
!113 = distinct !DISubprogram(name: "advance", scope: !3, file: !3, line: 41, type: !114, scopeLine: 42, flags: DIFlagPrototyped | DIFlagAllCallsDescribed, spFlags: DISPFlagDefinition | DISPFlagOptimized, unit: !2, retainedNodes: !125, keyInstructions: true)
!114 = !DISubroutineType(types: !115)
!115 = !{!6, !116, !6, !123}
!116 = !DIDerivedType(tag: DW_TAG_pointer_type, baseType: !117, size: 32)
!117 = !DIDerivedType(tag: DW_TAG_typedef, name: "Scan", file: !3, line: 13, baseType: !118)
!118 = distinct !DICompositeType(tag: DW_TAG_structure_type, name: "Scan", file: !3, line: 7, size: 128, elements: !119)
!119 = !{!120, !121, !122, !124}
!120 = !DIDerivedType(tag: DW_TAG_member, name: "position", scope: !118, file: !3, line: 9, baseType: !11, size: 32)
!121 = !DIDerivedType(tag: DW_TAG_member, name: "block", scope: !118, file: !3, line: 10, baseType: !6, size: 32, offset: 32)
!122 = !DIDerivedType(tag: DW_TAG_member, name: "direction", scope: !118, file: !3, line: 11, baseType: !123, size: 32, offset: 64)
!123 = !DIDerivedType(tag: DW_TAG_typedef, name: "Direction", file: !3, line: 5, baseType: !10)
!124 = !DIDerivedType(tag: DW_TAG_member, name: "amount", scope: !118, file: !3, line: 12, baseType: !37, size: 32, offset: 96)
!125 = !{!126, !127, !128}
!126 = !DILocalVariable(name: "scan", arg: 1, scope: !113, file: !3, line: 41, type: !116)
!127 = !DILocalVariable(name: "last", arg: 2, scope: !113, file: !3, line: 41, type: !6)
!128 = !DILocalVariable(name: "direction", arg: 3, scope: !113, file: !3, line: 41, type: !123)
!129 = !{!130, !130, i64 0}
!130 = !{!"p1 _ZTS4Scan", !131, i64 0}
!131 = !{!"any pointer", !27, i64 0}
!132 = !DILocation(line: 41, column: 15, scope: !113)
!133 = !DILocation(line: 41, column: 34, scope: !113)
!134 = !DILocation(line: 41, column: 50, scope: !113)
!135 = !DILocation(line: 0, scope: !113)
!136 = !DILocation(line: 43, column: 8, scope: !137)
!137 = distinct !DILexicalBlock(scope: !113, file: !3, line: 43, column: 6)
!138 = !DILocation(line: 43, column: 14, scope: !137)
!139 = !DILocation(line: 43, column: 6, scope: !137)
!140 = !{!141, !26, i64 0}
!141 = !{!"Scan", !26, i64 0, !26, i64 4, !26, i64 8, !26, i64 12}
!142 = !DILocation(line: 43, column: 6, scope: !137, atomGroup: 1, atomRank: 2)
!143 = !DILocation(line: 43, column: 6, scope: !137, atomGroup: 1, atomRank: 1)
!144 = !DILocation(line: 43, column: 23, scope: !137, atomGroup: 2, atomRank: 2)
!145 = !DILocation(line: 43, column: 23, scope: !137, atomGroup: 2, atomRank: 1)
!146 = !DILocation(line: 0, scope: !137)
!147 = !DILocation(line: 44, column: 3, scope: !137)
!148 = !DILocation(line: 44, column: 9, scope: !137)
!149 = !DILocation(line: 44, column: 16, scope: !137, atomGroup: 3, atomRank: 1)
!150 = !{!141, !26, i64 12}
!151 = !DILocation(line: 45, column: 6, scope: !152)
!152 = distinct !DILexicalBlock(scope: !113, file: !3, line: 45, column: 6)
!153 = !DILocation(line: 45, column: 12, scope: !152)
!154 = !{!141, !26, i64 4}
!155 = !DILocation(line: 45, column: 21, scope: !152)
!156 = !DILocation(line: 45, column: 18, scope: !152, atomGroup: 4, atomRank: 2)
!157 = !DILocation(line: 45, column: 18, scope: !152, atomGroup: 4, atomRank: 1)
!158 = !DILocation(line: 0, scope: !152)
!159 = !DILocation(line: 46, column: 3, scope: !152)
!160 = !DILocation(line: 46, column: 9, scope: !152)
!161 = !DILocation(line: 46, column: 14, scope: !152)
!162 = !DILocation(line: 46, column: 14, scope: !152, atomGroup: 5, atomRank: 2)
!163 = !DILocation(line: 46, column: 14, scope: !152, atomGroup: 5, atomRank: 1)
!164 = !DILocation(line: 47, column: 6, scope: !165)
!165 = distinct !DILexicalBlock(scope: !113, file: !3, line: 47, column: 6)
!166 = !DILocation(line: 47, column: 12, scope: !165)
!167 = !DILocation(line: 47, column: 20, scope: !165)
!168 = !DILocation(line: 47, column: 18, scope: !165, atomGroup: 6, atomRank: 2)
!169 = !DILocation(line: 47, column: 18, scope: !165, atomGroup: 6, atomRank: 1)
!170 = !DILocation(line: 0, scope: !165)
!171 = !DILocation(line: 48, column: 21, scope: !165, atomGroup: 7, atomRank: 2)
!172 = !DILocation(line: 48, column: 3, scope: !165)
!173 = !DILocation(line: 48, column: 9, scope: !165)
!174 = !DILocation(line: 48, column: 19, scope: !165, atomGroup: 7, atomRank: 1)
!175 = !{!141, !26, i64 8}
!176 = !DILocation(line: 49, column: 9, scope: !113)
!177 = !DILocation(line: 49, column: 15, scope: !113)
!178 = !DILocation(line: 49, column: 15, scope: !113, atomGroup: 8, atomRank: 2)
!179 = !DILocation(line: 49, column: 2, scope: !113, atomGroup: 8, atomRank: 1)
!180 = distinct !DISubprogram(name: "fill", scope: !3, file: !3, line: 67, type: !181, scopeLine: 68, flags: DIFlagPrototyped | DIFlagAllCallsDescribed, spFlags: DISPFlagDefinition | DISPFlagOptimized, unit: !2, retainedNodes: !202, keyInstructions: true)
!181 = !DISubroutineType(types: !182)
!182 = !{null, !183, !16, !11, !201}
!183 = !DIDerivedType(tag: DW_TAG_pointer_type, baseType: !184, size: 32)
!184 = !DIDerivedType(tag: DW_TAG_typedef, name: "Page", file: !3, line: 64, baseType: !185)
!185 = distinct !DICompositeType(tag: DW_TAG_structure_type, name: "Page", file: !3, line: 59, size: 224, elements: !186)
!186 = !{!187, !188, !199}
!187 = !DIDerivedType(tag: DW_TAG_member, name: "kind", scope: !185, file: !3, line: 61, baseType: !11, size: 32)
!188 = !DIDerivedType(tag: DW_TAG_member, name: "header", scope: !185, file: !3, line: 62, baseType: !189, size: 160, offset: 32)
!189 = !DIDerivedType(tag: DW_TAG_typedef, name: "Header", file: !3, line: 57, baseType: !190)
!190 = distinct !DICompositeType(tag: DW_TAG_structure_type, name: "Header", file: !3, line: 52, size: 160, elements: !191)
!191 = !{!192, !194, !195}
!192 = !DIDerivedType(tag: DW_TAG_member, name: "flags", scope: !190, file: !3, line: 54, baseType: !193, size: 16)
!193 = !DIBasicType(name: "unsigned short", size: 16, encoding: DW_ATE_unsigned)
!194 = !DIDerivedType(tag: DW_TAG_member, name: "flags2", scope: !190, file: !3, line: 55, baseType: !193, size: 16, offset: 16)
!195 = !DIDerivedType(tag: DW_TAG_member, name: "hashes", scope: !190, file: !3, line: 56, baseType: !196, size: 128, offset: 32)
!196 = !DICompositeType(tag: DW_TAG_array_type, baseType: !6, size: 128, elements: !197)
!197 = !{!198}
!198 = !DISubrange(count: 4)
!199 = !DIDerivedType(tag: DW_TAG_member, name: "next", scope: !185, file: !3, line: 63, baseType: !200, size: 32, offset: 192)
!200 = !DIDerivedType(tag: DW_TAG_pointer_type, baseType: !189, size: 32)
!201 = !DIDerivedType(tag: DW_TAG_pointer_type, baseType: null, size: 32)
!202 = !{!203, !204, !205, !206, !207}
!203 = !DILocalVariable(name: "page", arg: 1, scope: !180, file: !3, line: 67, type: !183)
!204 = !DILocalVariable(name: "hash", arg: 2, scope: !180, file: !3, line: 67, type: !16)
!205 = !DILocalVariable(name: "at", arg: 3, scope: !180, file: !3, line: 67, type: !11)
!206 = !DILocalVariable(name: "raw", arg: 4, scope: !180, file: !3, line: 67, type: !201)
!207 = !DILocalVariable(name: "local", scope: !180, file: !3, line: 69, type: !189)
!208 = !{!209, !209, i64 0}
!209 = !{!"p1 _ZTS4Page", !131, i64 0}
!210 = !DILocation(line: 67, column: 12, scope: !180)
!211 = !{!212, !212, i64 0}
!212 = !{!"p1 int", !131, i64 0}
!213 = !DILocation(line: 67, column: 32, scope: !180)
!214 = !DILocation(line: 67, column: 42, scope: !180)
!215 = !{!131, !131, i64 0}
!216 = !DILocation(line: 67, column: 52, scope: !180)
!217 = !DILocation(line: 0, scope: !180)
!218 = !DILocation(line: 69, column: 2, scope: !180)
!219 = !DILocation(line: 69, column: 10, scope: !180)
!220 = !DILocation(line: 71, column: 8, scope: !180)
!221 = !DILocation(line: 71, column: 15, scope: !180, atomGroup: 1, atomRank: 1)
!222 = !{!223, !224, i64 2}
!223 = !{!"Header", !224, i64 0, !224, i64 2, !27, i64 4}
!224 = !{!"short", !27, i64 0}
!225 = !DILocation(line: 72, column: 30, scope: !180)
!226 = !DILocation(line: 72, column: 30, scope: !180, atomGroup: 2, atomRank: 2)
!227 = !DILocation(line: 72, column: 2, scope: !180)
!228 = !DILocation(line: 72, column: 8, scope: !180)
!229 = !DILocation(line: 72, column: 15, scope: !180)
!230 = !DILocation(line: 72, column: 22, scope: !180, atomGroup: 2, atomRank: 1)
!231 = !{!232, !224, i64 6}
!232 = !{!"Page", !26, i64 0, !223, i64 4, !233, i64 24}
!233 = !{!"p1 _ZTS6Header", !131, i64 0}
!234 = !DILocation(line: 73, column: 2, scope: !180)
!235 = !DILocation(line: 73, column: 8, scope: !180)
!236 = !{!232, !233, i64 24}
!237 = !DILocation(line: 73, column: 14, scope: !180)
!238 = !DILocation(line: 73, column: 20, scope: !180, atomGroup: 3, atomRank: 1)
!239 = !{!223, !224, i64 0}
!240 = !DILocation(line: 74, column: 2, scope: !180)
!241 = !DILocation(line: 74, column: 8, scope: !180)
!242 = !DILocation(line: 74, column: 15, scope: !180)
!243 = !DILocation(line: 74, column: 22, scope: !180)
!244 = !DILocation(line: 74, column: 26, scope: !180, atomGroup: 4, atomRank: 1)
!245 = !DILocation(line: 75, column: 3, scope: !180)
!246 = !DILocation(line: 75, column: 8, scope: !180, atomGroup: 5, atomRank: 1)
!247 = !DILocation(line: 76, column: 6, scope: !180)
!248 = !DILocation(line: 76, column: 6, scope: !180, atomGroup: 6, atomRank: 2)
!249 = !DILocation(line: 76, column: 6, scope: !180, atomGroup: 6, atomRank: 1)
!250 = !DILocation(line: 77, column: 3, scope: !180)
!251 = !DILocation(line: 77, column: 8, scope: !180, atomGroup: 7, atomRank: 1)
!252 = !DILocation(line: 78, column: 20, scope: !180)
!253 = !DILocation(line: 78, column: 25, scope: !180)
!254 = !DILocation(line: 78, column: 2, scope: !180)
!255 = !DILocation(line: 78, column: 29, scope: !180, atomGroup: 8, atomRank: 1)
!256 = !DILocation(line: 79, column: 1, scope: !180)
!257 = !DILocation(line: 79, column: 1, scope: !180, atomGroup: 9, atomRank: 1)
!258 = distinct !DISubprogram(name: "scan", scope: !3, file: !3, line: 88, type: !259, scopeLine: 89, flags: DIFlagPrototyped | DIFlagAllCallsDescribed, spFlags: DISPFlagDefinition | DISPFlagOptimized, unit: !2, retainedNodes: !270, keyInstructions: true)
!259 = !DISubroutineType(types: !260)
!260 = !{null, !261, !11}
!261 = !DIDerivedType(tag: DW_TAG_pointer_type, baseType: !262, size: 32)
!262 = !DIDerivedType(tag: DW_TAG_typedef, name: "Token", file: !3, line: 85, baseType: !263)
!263 = distinct !DICompositeType(tag: DW_TAG_union_type, name: "Token", file: !3, line: 81, size: 32, elements: !264)
!264 = !{!265, !266}
!265 = !DIDerivedType(tag: DW_TAG_member, name: "ival", scope: !263, file: !3, line: 83, baseType: !11, size: 32)
!266 = !DIDerivedType(tag: DW_TAG_member, name: "str", scope: !263, file: !3, line: 84, baseType: !267, size: 32)
!267 = !DIDerivedType(tag: DW_TAG_pointer_type, baseType: !268, size: 32)
!268 = !DIDerivedType(tag: DW_TAG_const_type, baseType: !269)
!269 = !DIBasicType(name: "char", size: 8, encoding: DW_ATE_signed_char)
!270 = !{!271, !272, !273}
!271 = !DILocalVariable(name: "token", arg: 1, scope: !258, file: !3, line: 88, type: !261)
!272 = !DILocalVariable(name: "value", arg: 2, scope: !258, file: !3, line: 88, type: !11)
!273 = !DILocalVariable(name: "local", scope: !258, file: !3, line: 90, type: !262)
!274 = !{!275, !275, i64 0}
!275 = !{!"p1 _ZTS5Token", !131, i64 0}
!276 = !DILocation(line: 88, column: 13, scope: !258)
!277 = !DILocation(line: 88, column: 24, scope: !258)
!278 = !DILocation(line: 0, scope: !258)
!279 = !DILocation(line: 90, column: 2, scope: !258)
!280 = !DILocation(line: 90, column: 9, scope: !258)
!281 = !DILocation(line: 92, column: 16, scope: !258, atomGroup: 1, atomRank: 2)
!282 = !DILocation(line: 92, column: 2, scope: !258)
!283 = !DILocation(line: 92, column: 14, scope: !258, atomGroup: 1, atomRank: 1)
!284 = !{!27, !27, i64 0}
!285 = !DILocation(line: 93, column: 15, scope: !258, atomGroup: 2, atomRank: 2)
!286 = !DILocation(line: 93, column: 13, scope: !258, atomGroup: 2, atomRank: 1)
!287 = !DILocation(line: 94, column: 3, scope: !258)
!288 = !DILocation(line: 94, column: 11, scope: !258, atomGroup: 3, atomRank: 1)
!289 = !{i64 0, i64 4, !284}
!290 = !DILocation(line: 95, column: 1, scope: !258)
!291 = !DILocation(line: 95, column: 1, scope: !258, atomGroup: 4, atomRank: 1)
!292 = distinct !DISubprogram(name: "guard", scope: !3, file: !3, line: 98, type: !293, scopeLine: 99, flags: DIFlagPrototyped | DIFlagAllCallsDescribed, spFlags: DISPFlagDefinition | DISPFlagOptimized, unit: !2, retainedNodes: !295, keyInstructions: true)
!293 = !DISubroutineType(types: !294)
!294 = !{!11, !201}
!295 = !{!296}
!296 = !DILocalVariable(name: "place", arg: 1, scope: !292, file: !3, line: 98, type: !201)
!297 = !DILocation(line: 98, column: 13, scope: !292)
!298 = !DILocation(line: 0, scope: !292)
!299 = !DILocation(line: 100, column: 18, scope: !300)
!300 = distinct !DILexicalBlock(scope: !292, file: !3, line: 100, column: 6)
!301 = !DILocation(line: 100, column: 6, scope: !300)
!302 = !DILocation(line: 100, column: 28, scope: !300, atomGroup: 1, atomRank: 2)
!303 = !DILocation(line: 100, column: 28, scope: !300, atomGroup: 1, atomRank: 1)
!304 = !DILocation(line: 0, scope: !300)
!305 = !DILocation(line: 101, column: 10, scope: !300, atomGroup: 2, atomRank: 2)
!306 = !DILocation(line: 101, column: 3, scope: !300, atomGroup: 2, atomRank: 1)
!307 = !DILocation(line: 102, column: 2, scope: !292, atomGroup: 3, atomRank: 1)
!308 = !DILocation(line: 103, column: 1, scope: !292, atomGroup: 4, atomRank: 2)
!309 = !DILocation(line: 103, column: 1, scope: !292, atomGroup: 4, atomRank: 1)
!310 = !DISubprogram(name: "__sigsetjmp", scope: !3, file: !3, line: 15, type: !311, flags: DIFlagPrototyped, spFlags: DISPFlagOptimized)
!311 = !DISubroutineType(types: !312)
!312 = !{!11, !201, !11}
